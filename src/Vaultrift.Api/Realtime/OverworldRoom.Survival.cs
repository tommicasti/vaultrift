using Vaultrift.Api.Contracts;
using Vaultrift.Api.Mapping;
using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Persistence;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Overworld;
using Vaultrift.Infrastructure.Persistence;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Api.Realtime;

public sealed partial class OverworldRoom
{
    public LiveOverworldResponse Build(string connectionId, PieceKind kind, int x, int y, int rotation) => Progress(connectionId, member =>
    {
        var area = member.Area;

        if (!area.IsSurface)
            return (false, "You cannot build underground.");

        var piece = OverworldCraft.PieceOf(kind);
        var tile = new Position(x, y);

        if (!area.Floor.Map.IsInside(tile))
            return (false, "Build inside this region.");

        if (Math.Abs(member.Hero.Position.X - x) > OverworldCraft.BuildReach || Math.Abs(member.Hero.Position.Y - y) > OverworldCraft.BuildReach)
            return (false, "Too far away.");

        if (kind != PieceKind.Bench && !NearBench(area, tile, OverworldCraft.BuildRadius))
            return (false, $"Build within {OverworldCraft.BuildRadius} tiles of a workbench. Build the workbench first.");

        if (area.State.PieceAt(x, y, other => OverworldCraft.PieceOf(Enum.Parse<PieceKind>(other.Kind)).Layer == piece.Layer) is not null)
            return (false, "Something is already built there.");

        if (!area.Floor.Map.IsInside(tile))
            return (false, "You can't build there.");

        var ground = area.Floor.Map.GetTile(tile);

        if (piece.Layer == PieceLayer.Top ? ground is TileType.Water or TileType.Lava or TileType.Wall or TileType.Veil : ground != TileType.Floor)
            return (false, "You cannot build there.");

        if (piece.Tile is not null && (Occupied(area, tile) || SitesOf(area).Any(site => site.At == tile)))
            return (false, "Something is in the way.");

        var player = member.Session.Player;

        if (Missing(player, piece.Costs) is { } missing)
            return (false, missing);

        foreach (var cost in piece.Costs)
            Consume(player, cost.ItemId, cost.Quantity);

        area.State.AddPiece(new PieceSave(kind.ToString(), x, y, ((rotation % 4) + 4) % 4, Owner: kind == PieceKind.Locker ? member.Session.Id : null));

        if (piece.Tile is { } built)
            area.Floor.Reshape([tile], built);

        SaveWorldSoon();
        return (true, $"{piece.Name} built.");
    });

    public LiveOverworldResponse Dismantle(string connectionId, int x, int y) => Progress(connectionId, member =>
    {
        var area = member.Area;

        if (!area.IsSurface)
            return (false, "Nothing to take down here.");

        if (Math.Abs(member.Hero.Position.X - x) > OverworldCraft.BuildReach || Math.Abs(member.Hero.Position.Y - y) > OverworldCraft.BuildReach)
            return (false, "Too far away.");

        var piece = area.State.PieceAt(x, y, found => Layer(found) == PieceLayer.Top)
            ?? area.State.PieceAt(x, y, found => Layer(found) == PieceLayer.Solid)
            ?? area.State.PieceAt(x, y, found => Layer(found) == PieceLayer.Ground);

        if (piece is null)
            return (false, "Nothing built there.");

        if (piece.Owner is { } owner && owner != member.Session.Id)
            return (false, "This personal chest belongs to someone else.");

        if (piece.Items is { Count: > 0 })
            return (false, "Empty the chest first.");

        var info = OverworldCraft.PieceOf(Enum.Parse<PieceKind>(piece.Kind));
        area.State.RemovePiece(piece);

        if (info.Tile is not null)
            area.Floor.Reshape([new Position(x, y)], TileType.Floor);

        foreach (var cost in info.Costs)
            Hand(member, cost.ItemId, cost.Quantity);

        SaveWorldSoon();
        return (true, $"{info.Name} taken down.");
    });

    public LiveOverworldResponse Craft(string connectionId, string recipeId) => Progress(connectionId, member =>
    {
        if (OverworldCraft.RecipeOf(recipeId) is not { } recipe)
            return (false, "Unknown recipe.");

        if (recipe.Station == CraftStation.Bench ? !member.IsNear(ZoneSiteKind.Bench) : !member.IsNear(ZoneSiteKind.Campfire))
            return (false, recipe.Station == CraftStation.Bench ? "Stand next to a workbench." : "Stand next to a fire.");

        if (recipe.RequiredBoss is { } boss && !_world.BossesBeaten.Contains(boss))
            return (false, $"Beat the {BossName(boss)} to learn this.");

        var player = member.Session.Player;

        if (Missing(player, recipe.Costs) is { } missing)
            return (false, missing);

        var item = new ItemInstance(ItemCatalog.Get(recipe.ItemId));

        if (!player.Inventory.CanAdd(item))
            return (false, "Your backpack is full.");

        foreach (var cost in recipe.Costs)
            Consume(player, cost.ItemId, cost.Quantity);

        player.Receive(item, recipe.Quantity);
        return (true, $"You make {item.Name}.");
    });

    public LiveOverworldResponse Upgrade(string connectionId, int entryId) => Progress(connectionId, member =>
    {
        if (!member.IsNear(ZoneSiteKind.Bench))
            return (false, "Stand next to a workbench.");

        var player = member.Session.Player;

        if (player.Inventory.Entries.FirstOrDefault(entry => entry.Id == entryId) is not { } entry)
            return (false, "That item is gone.");

        if (OverworldCraft.UpgradeCost(entry.Item.Definition) is not { } costs)
            return (false, "Only Common and Rare open world gear can be improved.");

        if (Missing(player, costs) is { } missing)
            return (false, missing);

        if (OverworldGear.Upgrade(entry.Item.Id, _random) is not { } better)
            return (false, "This piece cannot get better.");

        foreach (var cost in costs)
            Consume(player, cost.ItemId, cost.Quantity);

        player.Withdraw(entryId);
        player.Receive(new ItemInstance(better, entry.Item.Element), 1);
        return (true, $"Your {entry.Item.Name} is now {better.Rarity}.");
    });

    public LiveOverworldResponse Eat(string connectionId, int entryId) => Progress(connectionId, member =>
    {
        var player = member.Session.Player;

        if (player.Inventory.Entries.FirstOrDefault(entry => entry.Id == entryId) is not { Item.Definition: MaterialDefinition { Kind: MaterialKind.Food } } entry)
            return (false, "You cannot eat that.");

        player.Inventory.RemoveOne(entry.Id);

        if (entry.Item.Id != OverworldCraft.Roast)
        {
            _world.Snack(member.Session.Id, entry.Item.Id == OverworldCraft.RawMeat ? OverworldCraft.StarvingAfter : OverworldCraft.HungryAfter / 2);
            ApplyBoons();
            return (true, entry.Item.Id == OverworldCraft.RawMeat ? "You chew the raw meat. Not great, but filling." : $"You eat the {entry.Item.Name}. A little less hungry.");
        }

        _world.Feed(member.Session.Id, OverworldCraft.FedSeconds);
        ApplyBoons();
        return (true, $"You eat the {entry.Item.Name}. Well fed for {OverworldCraft.FedSeconds / 60} minutes.");
    });

    public LiveOverworldResponse StoreChest(string connectionId, int entryId) =>
        Progress(connectionId, member => Store(member, ChestNear(member), entryId));

    public LiveOverworldResponse TakeChest(string connectionId, int index) =>
        Progress(connectionId, member => Take(member, ChestNear(member), index));

    public LiveOverworldResponse StoreLocker(string connectionId, int entryId) =>
        Progress(connectionId, member => Store(member, LockerNear(member), entryId));

    public LiveOverworldResponse TakeLocker(string connectionId, int index) =>
        Progress(connectionId, member => Take(member, LockerNear(member), index));

    private (bool Ok, string Message) Store(Member member, PieceSave? chest, int entryId)
    {
        if (chest is null)
            return (false, "Stand next to a chest.");

        var items = chest.Items ?? [];

        if (items.Count >= OverworldCraft.ChestCapacity)
            return (false, "The chest is full.");

        if (member.Session.Player.Withdraw(entryId) is not { } entry)
            return (false, "That item is gone.");

        member.Area.State.ReplacePiece(chest, chest with { Items = [.. items, new DepositItem(new ItemSnapshot(entry.Item.Id, entry.Item.Element), entry.Quantity)] });
        SaveWorldSoon();
        return (true, $"{entry.Item.Name} goes in the chest.");
    }

    private (bool Ok, string Message) Take(Member member, PieceSave? chest, int index)
    {
        if (chest is null)
            return (false, "Stand next to a chest.");

        var items = chest.Items ?? [];

        if (index < 0 || index >= items.Count)
            return (false, "That item is gone.");

        var stored = items[index];
        var item = Restore(stored.Item);

        if (!member.Session.Player.Receive(item, stored.Quantity))
            return (false, "Your backpack is full.");

        member.Area.State.ReplacePiece(chest, chest with { Items = items.Where((_, position) => position != index).ToList() });
        SaveWorldSoon();
        return (true, $"You take {item.Name}.");
    }

    private static ItemInstance Restore(ItemSnapshot item) => new(VaultContent.Instance.Item(item.Id), item.Element);

    private void SaveWorldSoon()
    {
        if (_time - _worldSavedAt >= Room.SaveSeconds)
            SaveWorld();
    }

    private static PieceLayer Layer(PieceSave piece) => OverworldCraft.PieceOf(Enum.Parse<PieceKind>(piece.Kind)).Layer;

    private static bool NearBench(Area area, Position tile, int radius) =>
        area.State.Pieces.Any(piece => piece.Kind == nameof(PieceKind.Bench) && Math.Max(Math.Abs(piece.X - tile.X), Math.Abs(piece.Y - tile.Y)) <= radius);

    private bool Occupied(Area area, Position tile) =>
        _members.Values.Any(member => member.Area == area && Collision.TileOf(member.Hero.Position) == tile)
        || area.Floor.Monsters.Any(monster => !monster.IsDead && Collision.TileOf(monster.Position) == tile);

    private PieceSave? ChestNear(Member member) =>
        StorageNear(member, ZoneSiteKind.Chest, piece => piece.Kind == nameof(PieceKind.Chest));

    private PieceSave? LockerNear(Member member) =>
        StorageNear(member, ZoneSiteKind.Locker, piece => piece.Kind == nameof(PieceKind.Locker) && piece.Owner == member.Session.Id);

    private static PieceSave? StorageNear(Member member, ZoneSiteKind kind, Func<PieceSave, bool> match) =>
        member.Area.IsSurface
            ? member.Area.State.Pieces.FirstOrDefault(piece => match(piece) && IsNear(member, new ZoneSite(kind, new Position(piece.X, piece.Y), member.Area.Zone.Biome)))
            : null;

    private static IEnumerable<ZoneSite> SitesOf(Area area)
    {
        if (!area.IsSurface)
            return [];

        var built = area.State.Pieces
            .Select(piece => Enum.Parse<PieceKind>(piece.Kind) switch
            {
                PieceKind.Bed => new ZoneSite(ZoneSiteKind.Bed, new Position(piece.X, piece.Y), area.Zone.Biome),
                PieceKind.Fire => new ZoneSite(ZoneSiteKind.Campfire, new Position(piece.X, piece.Y), area.Zone.Biome),
                PieceKind.Bench => new ZoneSite(ZoneSiteKind.Bench, new Position(piece.X, piece.Y), area.Zone.Biome),
                PieceKind.Chest => new ZoneSite(ZoneSiteKind.Chest, new Position(piece.X, piece.Y), area.Zone.Biome),
                PieceKind.Locker => new ZoneSite(ZoneSiteKind.Locker, new Position(piece.X, piece.Y), area.Zone.Biome),
                _ => null
            })
            .OfType<ZoneSite>();

        return area.Zone.Sites.Concat(built);
    }

    private static string? Missing(Player player, IReadOnlyList<Cost> costs)
    {
        foreach (var cost in costs)
        {
            var have = Count(player, cost.ItemId);

            if (have < cost.Quantity)
                return $"You need {cost.Quantity} {ItemCatalog.Get(cost.ItemId).Name}: you have {have}.";
        }

        return null;
    }

    private void Hand(Member member, string itemId, int quantity)
    {
        var item = new ItemInstance(ItemCatalog.Get(itemId));

        if (member.Session.Player.Receive(item, quantity))
            return;

        for (var index = 0; index < quantity; index++)
            member.Area.Floor.Drop(Collision.TileOf(member.Hero.Position), item);
    }

    private void Gather(Area area, ObstacleBroken broken, List<LiveEvent> events)
    {
        if (!area.IsSurface || MemberOf(broken.HeroId) is not { } member)
            return;

        var biome = area.Zone.BiomeAt(broken.Tile);
        var node = OverworldCraft.NodeAt(_world.Seed, biome, area.Key.Zone.OriginX + broken.Tile.X, area.Key.Zone.OriginY + broken.Tile.Y);
        var pickaxe = Count(member.Session.Player, OverworldCraft.Pickaxe) > 0;
        area.State.Harvest(broken.Tile.X, broken.Tile.Y, _world.PlaySeconds);

        foreach (var harvest in OverworldCraft.HarvestOf(node, biome, pickaxe, _random))
        {
            var item = new ItemInstance(ItemCatalog.Get(harvest.ItemId));
            Hand(member, harvest.ItemId, harvest.Quantity);
            events.Add(new LootPickedUp(member.Hero.Id, 0, item));
        }

        member.Hero.Touch();
    }

    private bool IsChilled(Member member)
    {
        var area = member.Area;

        if (!area.IsSurface || member.Hero.IsDead || _world.ChosenPower(member.Session.Id) == HeroBoon.WinterHeart && _world.IsPowerActive(member.Session.Id))
            return false;

        var tile = Collision.TileOf(member.Hero.Position);

        if (!area.Floor.Map.IsInside(tile) || area.Zone.BiomeAt(tile) != OverworldBiome.Snow)
            return false;

        return !SitesOf(area).Any(site => site.Kind is ZoneSiteKind.Campfire or ZoneSiteKind.Spawn
            && Math.Max(Math.Abs(site.At.X - tile.X), Math.Abs(site.At.Y - tile.Y)) <= OverworldCraft.WarmthRadius);
    }

    private static List<string> PatchedRows(Zone zone, ZoneState state)
    {
        var rows = zone.Map.ToRows().Select(row => row.ToCharArray()).ToList();

        foreach (var (x, y) in state.Harvested.Keys)
            if (rows[y][x] == 'o')
                rows[y][x] = '.';

        foreach (var piece in state.Pieces)
            if (OverworldCraft.PieceOf(Enum.Parse<PieceKind>(piece.Kind)).Tile is { } tile)
                rows[piece.Y][piece.X] = DungeonMap.SymbolOf(tile);

        return rows.Select(row => new string(row)).ToList();
    }

    private List<string> ResourceRows(Zone zone, IReadOnlyList<string> rows, int fromX = 0, int fromY = 0)
    {
        var result = new List<string>(rows.Count);

        for (var y = 0; y < rows.Count; y++)
        {
            var row = new char[rows[y].Length];

            for (var x = 0; x < row.Length; x++)
            {
                if (rows[y][x] != 'o')
                {
                    row[x] = '.';
                    continue;
                }

                var local = new Position(fromX + x, fromY + y);
                var node = OverworldCraft.NodeAt(_world.Seed, zone.BiomeAt(local), zone.Coord.OriginX + local.X, zone.Coord.OriginY + local.Y);
                row[x] = node == ResourceNode.Tree ? 't' : 'r';
            }

            result.Add(new string(row));
        }

        return result;
    }

    private static List<LivePieceView> PieceViews(ZoneState state, int offsetX = 0, int offsetY = 0) =>
        state.Pieces.Select(piece => new LivePieceView(piece.Kind, piece.X + offsetX, piece.Y + offsetY, piece.Rotation)).ToList();

    private List<LiveCostView> CostViews(Player player, IReadOnlyList<Cost> costs) =>
        costs.Select(cost => new LiveCostView(cost.ItemId, ItemCatalog.Get(cost.ItemId).Name, cost.Quantity, Count(player, cost.ItemId))).ToList();

    private LiveRecipeView RecipeView(Player player, Recipe recipe)
    {
        var unlocked = recipe.RequiredBoss is not { } boss || _world.BossesBeaten.Contains(boss);
        var costs = CostViews(player, recipe.Costs);

        return new LiveRecipeView(
            recipe.Id,
            GameMapper.ToItemResponse(new ItemInstance(ItemCatalog.Get(recipe.ItemId))),
            recipe.Quantity,
            costs,
            unlocked,
            unlocked ? null : BossName(recipe.RequiredBoss!),
            unlocked && costs.All(cost => cost.Have >= cost.Need),
            recipe.Station.ToString());
    }

    private LiveBenchView? BenchView(Member member)
    {
        if (!member.IsNear(ZoneSiteKind.Bench))
            return null;

        var player = member.Session.Player;
        var recipes = OverworldCraft.Recipes
            .Where(recipe => recipe.Station == CraftStation.Bench)
            .Select(recipe => RecipeView(player, recipe))
            .ToList();

        var upgrades = player.Inventory.Entries
            .Where(entry => OverworldCraft.UpgradeCost(entry.Item.Definition) is not null)
            .Select(entry =>
            {
                var costs = CostViews(player, OverworldCraft.UpgradeCost(entry.Item.Definition)!);
                return new LiveUpgradeView(entry.Id, GameMapper.ToItemResponse(entry.Item), costs, costs.All(cost => cost.Have >= cost.Need));
            })
            .ToList();

        return new LiveBenchView(recipes, upgrades);
    }

    private List<LiveRecipeView>? FireView(Member member) =>
        member.IsNear(ZoneSiteKind.Campfire)
            ? OverworldCraft.Recipes.Where(recipe => recipe.Station == CraftStation.Fire).Select(recipe => RecipeView(member.Session.Player, recipe)).ToList()
            : null;

    private LiveStorageView? ChestView(Member member) => StorageView(ChestNear(member));

    private LiveStorageView? LockerView(Member member) => StorageView(LockerNear(member));

    private static LiveStorageView? StorageView(PieceSave? chest)
    {
        if (chest is null)
            return null;

        var slots = (chest.Items ?? [])
            .Select((stored, index) => new DepositSlotResponse(index, GameMapper.ToItemResponse(Restore(stored.Item)), stored.Quantity))
            .ToList();

        return new LiveStorageView(chest.X, chest.Y, slots, OverworldCraft.ChestCapacity);
    }

    private List<LiveBuildOption>? BuildView(Member member)
    {
        if (!member.Area.IsSurface)
            return null;

        var player = member.Session.Player;
        return OverworldCraft.Pieces
            .Select(piece =>
            {
                var costs = CostViews(player, piece.Costs);
                return new LiveBuildOption(piece.Kind.ToString(), piece.Name, costs, costs.All(cost => cost.Have >= cost.Need));
            })
            .ToList();
    }

    private bool BedExists(OverworldBed bed)
    {
        var coord = OverworldSession.CoordOf(bed.Zone);

        if (_world.ZoneAt(coord).Sites.Any(site => site.Kind is ZoneSiteKind.Bed or ZoneSiteKind.Spawn && site.At == new Position(bed.X, bed.Y)))
            return true;

        return _world.StateOf(coord).Pieces.Any(piece => piece.Kind == nameof(PieceKind.Bed) && piece.X == bed.X && piece.Y == bed.Y);
    }
}
