using Vaultrift.Engine.Overworld;

namespace Vaultrift.Infrastructure.Overworld;

public static class OverworldPlaces
{
    public const int ChestRefillSeconds = OverworldClock.CycleSeconds * 3;
    public const int PrayerSeconds = OverworldClock.CycleSeconds;
    public const int MimicIdOffset = 900;

    public static string NameOf(ZoneFeatureKind kind, OverworldBiome biome) => kind switch
    {
        ZoneFeatureKind.Pond when biome == OverworldBiome.Desert => "Oasis",
        ZoneFeatureKind.Pond when biome == OverworldBiome.Volcano => "Lava Pool",
        ZoneFeatureKind.Pond when biome == OverworldBiome.Snow => "Frozen Pond",
        ZoneFeatureKind.Pond => "Pond",
        ZoneFeatureKind.Ruins => "Ruins",
        ZoneFeatureKind.StoneCircle => "Stone Circle",
        ZoneFeatureKind.Camp => "Abandoned Camp",
        ZoneFeatureKind.Graveyard => "Graveyard",
        _ => "Grove"
    };
}
