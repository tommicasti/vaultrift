using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Randomness;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Levels;

namespace Vaultrift.Infrastructure.Overworld;

public sealed class OverworldLoot : ILootTable
{
    private readonly ILootTable _inner;
    private readonly IRandom _random;

    public OverworldLoot(GearMaterial material, IRandom random, ILootTable? inner = null)
    {
        ArgumentNullException.ThrowIfNull(random);

        Material = material;
        _random = random;
        _inner = inner ?? new VaultLoot(random);
    }

    public GearMaterial Material { get; }

    public bool Meat { get; init; } = true;

    public static MaterialDefinition? OfferingOf(Enemy enemy)
    {
        ArgumentNullException.ThrowIfNull(enemy);

        var info = OverworldCatalog.All.FirstOrDefault(biome => biome.OfferingMonsterId == enemy.Kind.Id);
        return info is null ? null : OverworldProgress.StepOf(info.Biome)?.Offering;
    }

    public static double OfferingChance(Enemy enemy) =>
        OverworldCatalog.All.FirstOrDefault(biome => biome.OfferingMonsterId == enemy.Kind.Id)?.OfferingChance ?? 0;

    public ItemInstance? RollDrop(Enemy enemy, LootContext context)
    {
        ArgumentNullException.ThrowIfNull(enemy);

        if (!enemy.IsSummoned && OfferingOf(enemy) is { } offering && _random.NextDouble() < OfferingChance(enemy))
            return new ItemInstance(offering);

        if (enemy.Kind.IsTimid)
            return Meat ? new ItemInstance(ItemCatalog.Get(OverworldCraft.RawMeat)) : null;

        if (!enemy.IsSummoned && !enemy.Kind.IsBoss && Meat && _random.NextDouble() < OverworldCraft.MeatChance)
            return new ItemInstance(ItemCatalog.Get(OverworldCraft.RawMeat));

        return Recast(_inner.RollDrop(enemy, context));
    }

    public ItemInstance? RollChest(LootContext context) => Recast(_inner.RollChest(context));

    public ItemInstance? Recast(ItemInstance? item)
    {
        if (item?.Definition is EquipmentDefinition { Rarity: Rarity.Legendary, IsBound: false } legendary && legendary is not GearDefinition { ClassId: not null }
            && OverworldGear.Attune(legendary, Material) is { } attuned)
            return ItemRoller.Roll(attuned, _random);

        if (item?.Definition is not EquipmentDefinition equipment || equipment.Rarity is not (Rarity.Common or Rarity.Rare or Rarity.Epic))
            return item;

        if (equipment is EquipmentDefinition { IsBound: true } || equipment is WeaponDefinition { Spell: not null } || equipment is GearDefinition { ClassId: not null })
            return item;

        var kind = OverworldGear.KindOf(equipment);

        if (kind.Length == 0)
            return item;

        return ItemRoller.Roll(OverworldGear.Roll(Material, kind, equipment.Rarity, _random), _random);
    }
}
