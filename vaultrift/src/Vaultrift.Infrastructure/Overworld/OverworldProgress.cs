using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Realtime;
using Vaultrift.Infrastructure.Content;

namespace Vaultrift.Infrastructure.Overworld;

public sealed record OverworldStep(
    OverworldBiome Biome,
    MaterialDefinition Offering,
    MaterialDefinition Relic,
    MaterialDefinition Trophy,
    string DungeonBiomeId,
    string? RequiredBoss,
    HeroBoon Power,
    string PowerName,
    string PowerDescription,
    GearMaterial Loot);

public static class OverworldProgress
{
    public const string RiftKey = "dune-scorpion";
    public const int PowerSeconds = 5 * 60;
    public const int PowerCooldownSeconds = 20 * 60;
    public const int MinDungeonFloors = 3;
    public const int MaxDungeonFloors = 5;

    public static IReadOnlyList<OverworldStep> Steps { get; } =
    [
        new(OverworldBiome.Forest,
            Offering("offering-spider-silk", "Spider Silk", "Spun by forest spiders. The troll's altar asks for 5."),
            Relic("relic-spore-heart", "Spore Heart", "Taken from the Mushroom King in the Fungal Grotto. Wakes the forest altar."),
            Trophy("trophy-troll", "Troll Trophy", "Bring it to a power stone to learn Woodland Stride."),
            "fungal", null, HeroBoon.Swift, "Woodland Stride", "Run 25% faster", GearMaterial.Flint),
        new(OverworldBiome.Swamp,
            Offering("offering-eel-scale", "Eel Scale", "Slick and green. The swamp altar asks for 6."),
            Relic("relic-drowned-pearl", "Drowned Pearl", "Taken from the Kraken in the Sunken Ruins. Wakes the swamp altar."),
            Trophy("trophy-spider-queen", "Spider Queen Trophy", "Bring it to a power stone to learn Moss Skin."),
            "ruins", "troll", HeroBoon.MossSkin, "Moss Skin", "Immune to poison", GearMaterial.Iron),
        new(OverworldBiome.Snow,
            Offering("offering-cyclops-eye", "Cyclops Eye", "Still staring. The snow altar asks for 8."),
            Relic("relic-crystal-shard", "Heart Crystal", "Taken from the Crystal Golem in the Crystal Mines. Wakes the snow altar."),
            Trophy("trophy-frost-yeti", "Frost Yeti Trophy", "Bring it to a power stone to learn Winter Heart."),
            "mines", "spider-queen", HeroBoon.WinterHeart, "Winter Heart", "Half damage from frost attacks", GearMaterial.Iron),
        new(OverworldBiome.Castle,
            Offering("offering-gargoyle-shard", "Gargoyle Shard", "Cold stone that twitches. The castle altar asks for 8."),
            Relic("relic-black-seal", "Black Seal", "Taken from the Rat King in the Crypt. Wakes the castle altar."),
            Trophy("trophy-black-knight", "Black Knight Trophy", "Bring it to a power stone to learn Banner."),
            "crypt", "frost-yeti", HeroBoon.Banner, "Banner", "You and allies within 6 tiles take 15% less damage", GearMaterial.Steel),
        new(OverworldBiome.Desert,
            Offering("offering-salamander-gland", "Salamander Gland", "Warm to the touch. The desert altar asks for 10."),
            Relic("relic-griffin-eye", "Griffin Eye", "Taken from the Storm Griffin in the Sky Temple. Wakes the desert altar."),
            Trophy("trophy-dune-scorpion", "Dune Scorpion Trophy", "Bring it to a power stone to learn Desert Eye."),
            "sky", "black-knight", HeroBoon.DesertEye, "Desert Eye", "Dungeon chests show on your map", GearMaterial.Steel)
    ];

    public static IReadOnlyList<MaterialDefinition> Items { get; } =
        Steps.SelectMany(step => new[] { step.Offering, step.Relic, step.Trophy }).ToList();

    public static OverworldStep? StepOf(OverworldBiome biome) => Steps.FirstOrDefault(step => step.Biome == biome);

    public static OverworldStep? StepOfBoss(string bossId) => Steps.FirstOrDefault(step => OverworldCatalog.Of(step.Biome).AltarBossId == bossId);

    public static OverworldStep? StepOfPower(HeroBoon power) => Steps.FirstOrDefault(step => step.Power == power);

    public static MaterialDefinition? FindItem(string id) => Items.FirstOrDefault(item => item.Id == id);

    public static GearMaterial LootOf(OverworldBiome biome) => StepOf(biome)?.Loot ?? GearMaterial.Steel;

    public static int DungeonFloors(ulong seed, OverworldBiome biome) =>
        MinDungeonFloors + (int)(WorldNoise.Hash(seed, (int)biome, 0, 71) * (MaxDungeonFloors - MinDungeonFloors + 1)) % (MaxDungeonFloors - MinDungeonFloors + 1);

    public static string DungeonName(OverworldBiome biome) =>
        biome == OverworldBiome.Volcano ? "The Rift" : BiomeCatalog.Get(StepOf(biome)!.DungeonBiomeId).Name;

    public static string? RequiredBossFor(OverworldBiome biome) =>
        biome == OverworldBiome.Volcano ? RiftKey : StepOf(biome)?.RequiredBoss;

    private static MaterialDefinition Offering(string id, string name, string description) => new(id, name, Rarity.Common, MaterialKind.Offering, description);

    private static MaterialDefinition Relic(string id, string name, string description) => new(id, name, Rarity.Epic, MaterialKind.Relic, description);

    private static MaterialDefinition Trophy(string id, string name, string description) => new(id, name, Rarity.Legendary, MaterialKind.Trophy, description);
}
