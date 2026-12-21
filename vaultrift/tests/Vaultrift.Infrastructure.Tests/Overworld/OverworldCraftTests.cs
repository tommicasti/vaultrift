using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Persistence;
using Vaultrift.Engine.Randomness;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Overworld;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Infrastructure.Tests.Overworld;

public class OverworldCraftTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 5, 10, 0, 0, TimeSpan.Zero);

    [Fact]
    public void EveryRecipeMakesARealItemFromRealItems()
    {
        Assert.Equal(OverworldCraft.Recipes.Count, OverworldCraft.Recipes.Select(recipe => recipe.Id).Distinct().Count());

        foreach (var recipe in OverworldCraft.Recipes)
        {
            Assert.NotNull(ItemCatalog.Get(recipe.ItemId));
            Assert.All(recipe.Costs, cost => Assert.NotNull(ItemCatalog.Get(cost.ItemId)));
        }
    }

    [Fact]
    public void BenchGearIsCommonAndEachTierWaitsForItsBoss()
    {
        Assert.Equal(Rarity.Common, ItemCatalog.Get(OverworldCraft.RecipeOf("bronze-sword")!.ItemId).Rarity);
        Assert.Null(OverworldCraft.RecipeOf("flint-sword")!.RequiredBoss);
        Assert.Equal("troll", OverworldCraft.RecipeOf("bronze-sword")!.RequiredBoss);
        Assert.Equal("spider-queen", OverworldCraft.RecipeOf("iron-sword")!.RequiredBoss);
        Assert.Equal("frost-yeti", OverworldCraft.RecipeOf("steel-sword")!.RequiredBoss);
        Assert.Equal("troll", OverworldCraft.RecipeOf("lantern-bronze")!.RequiredBoss);
    }

    [Fact]
    public void UpgradingAddsABonusAndStopsAtEpic()
    {
        var random = new SeededRandom(9);
        var common = ItemCatalog.Get(OverworldCraft.RecipeOf("bronze-sword")!.ItemId);

        var rare = OverworldGear.Upgrade(common.Id, random)!;
        var epic = OverworldGear.Upgrade(rare.Id, random)!;

        Assert.Equal(Rarity.Rare, rare.Rarity);
        Assert.Equal(Rarity.Epic, epic.Rarity);
        Assert.True(((EquipmentDefinition)epic).Modifiers.Sum(modifier => modifier.Amount) > ((EquipmentDefinition)common).Modifiers.Sum(modifier => modifier.Amount));
        Assert.Null(OverworldGear.Upgrade(epic.Id, random));
        Assert.Null(OverworldCraft.UpgradeCost(epic));
    }

    [Fact]
    public void UpgradesCostOfferingsAndBarsOfTheirMaterial()
    {
        var bronze = ItemCatalog.Get(OverworldCraft.RecipeOf("bronze-sword")!.ItemId);
        var iron = ItemCatalog.Get(OverworldCraft.RecipeOf("iron-head")!.ItemId);

        Assert.Equal([new Cost("offering-spider-silk", 3), new Cost(OverworldCraft.BronzeBar, 1)], OverworldCraft.UpgradeCost(bronze));
        Assert.Equal([new Cost("offering-eel-scale", 3), new Cost(OverworldCraft.IronBar, 1)], OverworldCraft.UpgradeCost(iron));
        Assert.Null(OverworldCraft.UpgradeCost(ItemCatalog.Get("sword-rare")));
    }

    [Fact]
    public void RocksGiveOreOnlyToAPickaxe()
    {
        var random = new SeededRandom(5);

        var bare = OverworldCraft.HarvestOf(ResourceNode.Rock, OverworldBiome.Forest, pickaxe: false, random);
        var mined = OverworldCraft.HarvestOf(ResourceNode.Rock, OverworldBiome.Forest, pickaxe: true, random);
        var swamp = OverworldCraft.HarvestOf(ResourceNode.Rock, OverworldBiome.Swamp, pickaxe: true, random);
        var tree = OverworldCraft.HarvestOf(ResourceNode.Tree, OverworldBiome.Forest, pickaxe: true, random);

        Assert.DoesNotContain(bare, harvest => harvest.ItemId is OverworldCraft.CopperOre or OverworldCraft.TinOre);
        Assert.Contains(mined, harvest => harvest.ItemId is OverworldCraft.CopperOre or OverworldCraft.TinOre);
        Assert.Contains(swamp, harvest => harvest.ItemId == OverworldCraft.IronOre);
        Assert.All(tree, harvest => Assert.Equal(OverworldCraft.Wood, harvest.ItemId));
    }

    [Fact]
    public void ForestsAreMostlyTreesAndVolcanoesAllRock()
    {
        var forest = Enumerable.Range(0, 400).Count(index => OverworldCraft.NodeAt(42, OverworldBiome.Forest, index, 7) == ResourceNode.Tree);
        var volcano = Enumerable.Range(0, 400).Count(index => OverworldCraft.NodeAt(42, OverworldBiome.Volcano, index, 7) == ResourceNode.Tree);

        Assert.InRange(forest, 250, 350);
        Assert.Equal(0, volcano);
        Assert.Equal(OverworldCraft.NodeAt(42, OverworldBiome.Forest, 3, 4), OverworldCraft.NodeAt(42, OverworldBiome.Forest, 3, 4));
    }

    [Fact]
    public void HarvestedNodesGrowBack()
    {
        var state = new ZoneState(1);
        state.Harvest(4, 5, 100);

        Assert.Equal(0, state.Regrow(100 + OverworldCraft.RegrowSeconds - 1, OverworldCraft.RegrowSeconds));
        Assert.Single(state.Harvested);
        Assert.Equal(1, state.Regrow(100 + OverworldCraft.RegrowSeconds, OverworldCraft.RegrowSeconds));
        Assert.Empty(state.Harvested);
    }

    [Fact]
    public void BuildingsAndHarvestsComeBackFromTheSave()
    {
        var hero = Guid.NewGuid();
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 42);
        var state = world.StateOf(ZoneCoord.Start);
        state.Harvest(3, 3, 0);
        state.AddPiece(new PieceSave(nameof(PieceKind.Bench), 10, 11, 0));
        state.AddPiece(new PieceSave(nameof(PieceKind.Chest), 11, 11, 2, [new DepositItem(new ItemSnapshot(OverworldCraft.Wood, null), 7)]));
        world.Feed(hero, OverworldCraft.FedSeconds);

        var restored = OverworldSession.Restore(world.ToEntry(Now));
        var zone = restored.StateOf(ZoneCoord.Start);

        Assert.Equal(2, zone.Pieces.Count);
        Assert.Equal(7, zone.Pieces.Single(piece => piece.Kind == nameof(PieceKind.Chest)).Items![0].Quantity);
        Assert.True(zone.Harvested.ContainsKey((3, 3)));
        Assert.True(restored.IsFed(hero));
    }

    [Fact]
    public void HungerGrowsFromTheLastMealAndASnackEasesIt()
    {
        var hero = Guid.NewGuid();
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 42);
        Assert.False(world.IsHungry(hero));

        world.Play(OverworldCraft.HungryAfter);
        Assert.True(world.IsHungry(hero));
        Assert.False(world.IsStarving(hero));

        world.Play(OverworldCraft.StarvingAfter - OverworldCraft.HungryAfter);
        Assert.True(world.IsStarving(hero));

        world.Snack(hero, OverworldCraft.HungryAfter / 2);
        Assert.False(world.IsStarving(hero));
        Assert.True(world.IsHungry(hero));

        world.Feed(hero, OverworldCraft.FedSeconds);
        Assert.True(world.IsFed(hero));
        Assert.False(world.IsHungry(hero));
    }

    [Fact]
    public void HungerComesBackFromTheSave()
    {
        var hero = Guid.NewGuid();
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 42);
        world.Feed(hero, OverworldCraft.FedSeconds);
        world.Play(OverworldCraft.StarvingAfter);

        var restored = OverworldSession.Restore(world.ToEntry(Now));

        Assert.True(restored.IsStarving(hero));
    }

    [Fact]
    public void ALegendaryKeepsItsEffectAndTakesTheZoneMaterial()
    {
        var twinfang = (WeaponDefinition)ItemCatalog.Get("sword-twinfang");
        var flint = (WeaponDefinition)OverworldGear.Attune(twinfang, GearMaterial.Flint)!;
        var steel = (WeaponDefinition)OverworldGear.Attune(twinfang, GearMaterial.Steel)!;

        Assert.Equal(twinfang.Effects, steel.Effects);
        Assert.Equal(twinfang.Name, steel.Name);
        Assert.Equal(Rarity.Legendary, steel.Rarity);
        Assert.True(steel.Modifiers.Single(modifier => modifier.Stat == StatType.Attack).Amount > flint.Modifiers.Single(modifier => modifier.Stat == StatType.Attack).Amount);
        Assert.Equal(twinfang.Modifiers.Single(modifier => modifier.Stat == StatType.Evasion), steel.Modifiers.Single(modifier => modifier.Stat == StatType.Evasion));
        Assert.Same(steel, ItemCatalog.Get(steel.Id));
    }

    [Fact]
    public void TheOpenWorldRecastsLegendaryDrops()
    {
        var loot = new OverworldLoot(GearMaterial.Iron, new SeededRandom(3));
        var recast = loot.Recast(new ItemInstance(ItemCatalog.Get("shield-dawnwall")))!;

        Assert.True(recast.Definition.Id.StartsWith(OverworldGear.LegendaryPrefix + "iron-", StringComparison.Ordinal));
    }

    [Fact]
    public void APersonalChestKeepsItsOwnerInTheSave()
    {
        var owner = Guid.NewGuid();
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 42);
        world.StateOf(ZoneCoord.Start).AddPiece(new PieceSave(nameof(PieceKind.Locker), 12, 11, 0, [new DepositItem(new ItemSnapshot(OverworldCraft.Stone, null), 3)], owner));
        world.StateOf(ZoneCoord.Start).AddPiece(new PieceSave(nameof(PieceKind.Chest), 13, 11, 0));

        var zone = OverworldSession.Restore(world.ToEntry(Now)).StateOf(ZoneCoord.Start);

        Assert.Equal(owner, zone.Pieces.Single(piece => piece.Kind == nameof(PieceKind.Locker)).Owner);
        Assert.Equal(3, zone.Pieces.Single(piece => piece.Kind == nameof(PieceKind.Locker)).Items![0].Quantity);
        Assert.Null(zone.Pieces.Single(piece => piece.Kind == nameof(PieceKind.Chest)).Owner);
        Assert.Equal(Engine.World.TileType.Structure, OverworldCraft.PieceOf(PieceKind.Locker).Tile);
    }

    [Fact]
    public void OnlyRoofAndFloorLetYouWalk()
    {
        Assert.Null(OverworldCraft.PieceOf(PieceKind.Floor).Tile);
        Assert.Null(OverworldCraft.PieceOf(PieceKind.Roof).Tile);
        Assert.Equal(Engine.World.TileType.Door, OverworldCraft.PieceOf(PieceKind.Door).Tile);
        Assert.Equal(Engine.World.TileType.Structure, OverworldCraft.PieceOf(PieceKind.Wall).Tile);
        Assert.Equal(Engine.World.TileType.Structure, OverworldCraft.PieceOf(PieceKind.Bed).Tile);
    }

    [Fact]
    public void EveryCraftItemIsInTheCatalog()
    {
        foreach (var item in OverworldCraft.Items)
            Assert.Same(item, ItemCatalog.Get(item.Id));
    }
}
