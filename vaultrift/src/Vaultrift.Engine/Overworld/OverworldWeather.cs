namespace Vaultrift.Engine.Overworld;

public enum WeatherKind
{
    Clear,
    Rain,
    Snow,
    Sandstorm,
    Ashfall
}

public static class OverworldWeather
{
    public const int SpellSeconds = 240;
    public const int SandstormVision = 9;

    public static double ChanceOf(OverworldBiome biome) => biome switch
    {
        OverworldBiome.Swamp => 0.5,
        OverworldBiome.Snow => 0.45,
        OverworldBiome.Castle => 0.35,
        OverworldBiome.Forest => 0.3,
        OverworldBiome.Volcano => 0.3,
        OverworldBiome.Desert => 0.2,
        _ => 0
    };

    public static WeatherKind KindOf(OverworldBiome biome) => biome switch
    {
        OverworldBiome.Snow => WeatherKind.Snow,
        OverworldBiome.Desert => WeatherKind.Sandstorm,
        OverworldBiome.Volcano => WeatherKind.Ashfall,
        _ => WeatherKind.Rain
    };

    public static WeatherKind At(ulong seed, long seconds, OverworldBiome biome)
    {
        var spell = Math.Max(0, seconds) / SpellSeconds;
        return Roll(seed, spell, biome) < ChanceOf(biome) ? KindOf(biome) : WeatherKind.Clear;
    }

    public static int SecondsLeft(long seconds) => SpellSeconds - (int)(Math.Max(0, seconds) % SpellSeconds);

    public static bool PutsOutFires(WeatherKind weather) => weather is WeatherKind.Rain or WeatherKind.Snow;

    public static int Vision(int vision, WeatherKind weather) => weather == WeatherKind.Sandstorm ? Math.Min(vision, SandstormVision) : vision;

    private static double Roll(ulong seed, long spell, OverworldBiome biome)
    {
        var value = seed ^ ((ulong)spell * 0x9E3779B97F4A7C15UL) ^ ((ulong)biome * 0xC2B2AE3D27D4EB4FUL);
        value = (value ^ (value >> 30)) * 0xBF58476D1CE4E5B9UL;
        value = (value ^ (value >> 27)) * 0x94D049BB133111EBUL;
        value ^= value >> 31;
        return (value >> 11) * (1.0 / (1UL << 53));
    }
}
