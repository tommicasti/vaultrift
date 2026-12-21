using Vaultrift.Engine.Overworld;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Levels;

namespace Vaultrift.Infrastructure.Overworld;

public sealed record OverworldBiomeInfo(OverworldBiome Biome, string BiomeId, string AltarBossId, string? OfferingMonsterId, int Offerings, double OfferingChance);

public static class OverworldCatalog
{
    public static IReadOnlyList<OverworldBiomeInfo> All { get; } =
    [
        new(OverworldBiome.Forest, "forest", "troll", "spider", 5, 0.40),
        new(OverworldBiome.Swamp, "swamp", "spider-queen", "eel", 6, 0.35),
        new(OverworldBiome.Snow, "snow", "frost-yeti", "cyclops", 8, 0.30),
        new(OverworldBiome.Castle, "castle", "black-knight", "gargoyle", 8, 0.30),
        new(OverworldBiome.Desert, "desert", "dune-scorpion", "salamander", 10, 0.35),
        new(OverworldBiome.Volcano, "volcano", "custode", null, 0, 0)
    ];

    public static OverworldBiomeInfo Of(OverworldBiome biome) => All.First(info => info.Biome == biome);

    public static IReadOnlyList<string> MonstersOf(OverworldBiome biome) => BiomeCatalog.Get(Of(biome).BiomeId).MonsterIds;

    public static int FloorOf(int level) => Math.Clamp(level, 1, VaultFloors.RolledFloors);

    public static string BiomeIdOf(OverworldBiome biome) => Of(biome).BiomeId;

    public static char LetterOf(OverworldBiome biome) => biome switch
    {
        OverworldBiome.Forest => 'f',
        OverworldBiome.Swamp => 's',
        OverworldBiome.Snow => 'n',
        OverworldBiome.Castle => 'c',
        OverworldBiome.Desert => 'd',
        _ => 'v'
    };
}
