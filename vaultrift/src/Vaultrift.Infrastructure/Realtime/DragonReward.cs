using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Randomness;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Infrastructure.Realtime;

public sealed record DragonGrant(ItemInstance Item, bool Stashed, RewardKind Kind);

public static class DragonReward
{
    public static int TierFor(Difficulty difficulty) => Math.Min(Math.Clamp((int)difficulty + 1, 1, ItemCatalog.DragonShardTiers), PeakFor(difficulty));

    public static int PeakFor(Difficulty difficulty) =>
        difficulty == Difficulty.Hardcore ? ItemCatalog.DragonShardTiers : ItemCatalog.DragonShardTiers - 1;

    public static IReadOnlyList<ItemInstance> For(string? classId, Difficulty difficulty, IRandom random)
    {
        ArgumentNullException.ThrowIfNull(random);

        var element = RollElement(random);

        return ItemCatalog.DragonShardSet(classId, TierFor(difficulty), element)
            .Select(shard => Forge(shard, element))
            .ToList();
    }

    public static IReadOnlyList<DragonGrant> Grant(Player player, Guid accountId, string? classId, Difficulty difficulty, IVaultSaver vault, IRandom random)
    {
        ArgumentNullException.ThrowIfNull(player);
        ArgumentNullException.ThrowIfNull(vault);
        ArgumentNullException.ThrowIfNull(random);

        var owned = player.Equipment.Values
            .Concat(player.Inventory.Entries)
            .Select(entry => (entry.Item, OnHero: true))
            .Concat(vault.Deposit(accountId).Select(stored => (stored.Item, OnHero: false)))
            .Where(candidate => ItemCatalog.DragonFamily(candidate.Item.Id) is not null)
            .ToList();

        var grants = new List<DragonGrant>();
        var mastered = false;

        foreach (var piece in For(classId, difficulty, random))
        {
            var family = ItemCatalog.DragonFamily(piece.Id);
            var mine = owned
                .Where(candidate => ItemCatalog.DragonFamily(candidate.Item.Id) == family)
                .OrderByDescending(candidate => ItemCatalog.DragonTier(candidate.Item.Id))
                .FirstOrDefault();

            if (mine.Item is null)
            {
                grants.Add(Give(player, accountId, vault, piece, RewardKind.New));
                continue;
            }

            if (ItemCatalog.DragonTier(mine.Item.Id) >= PeakFor(difficulty) || ItemCatalog.NextDragonTier(mine.Item.Id) is not { } next)
            {
                mastered = true;
                continue;
            }

            var reforged = new ItemInstance(next, mine.Item.Element);
            var done = mine.OnHero ? player.TryReforge(mine.Item.Id, reforged) : vault.Reforge(accountId, mine.Item.Id, reforged);

            if (done)
                grants.Add(new DragonGrant(reforged, !mine.OnHero, RewardKind.Reforged));
        }

        if (grants.Count == 0 && mastered)
            grants.Add(Give(player, accountId, vault, Legendary(random), RewardKind.Mastered));

        return grants;
    }

    private static DragonGrant Give(Player player, Guid accountId, IVaultSaver vault, ItemInstance item, RewardKind kind)
    {
        var kept = item.Definition is EquipmentDefinition { IsBound: true } ? player.Inventory.TryAddBound(item) : player.Inventory.TryAdd(item);

        if (!kept)
            vault.Keep(accountId, item);

        return new DragonGrant(item, !kept, kind);
    }

    private static ItemInstance Legendary(IRandom random)
    {
        var legendaries = ItemCatalog.Equipment.Where(item => item.Rarity == Rarity.Legendary).ToList();
        return new ItemInstance(random.Pick(legendaries));
    }

    private static Element RollElement(IRandom random)
    {
        var elements = Enum.GetValues<Element>();
        return elements[Math.Min(elements.Length - 1, (int)(random.NextDouble() * elements.Length))];
    }

    private static ItemInstance Forge(EquipmentDefinition shard, Element element) =>
        new(shard, ItemInstance.CanHaveElement(shard) && shard.FixedElement is null ? element : null);
}
