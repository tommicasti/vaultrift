namespace Vaultrift.Engine.Overworld;

public static class OverworldRules
{
    public const int ZonesPerSide = 49;
    public const int ZoneSize = 60;
    public const int WorldSize = ZonesPerSide * ZoneSize;
    public const int Center = WorldSize / 2;
    public const int StartZone = ZonesPerSide / 2;
    public const int PatchSize = 430;
    public const int StartClearing = 330;
    public const double BlendWidth = 24;
    public const double WarpAmplitude = 90;
    public const double WarpScale = 0.005;

    public static double MaxDistance { get; } = Center * Math.Sqrt(2);

    private static readonly Dictionary<OverworldBiome, (int Low, int High)> Levels = new()
    {
        [OverworldBiome.Forest] = (1, 8),
        [OverworldBiome.Swamp] = (8, 15),
        [OverworldBiome.Snow] = (15, 22),
        [OverworldBiome.Castle] = (22, 30),
        [OverworldBiome.Desert] = (30, 38),
        [OverworldBiome.Volcano] = (38, 45)
    };

    private static readonly Dictionary<OverworldBiome, (double Floor, double Peak)> Spread = new()
    {
        [OverworldBiome.Forest] = (0.25, 0.05),
        [OverworldBiome.Swamp] = (0.05, 0.3),
        [OverworldBiome.Snow] = (0.05, 0.48),
        [OverworldBiome.Castle] = (0.04, 0.64),
        [OverworldBiome.Desert] = (0.03, 0.8),
        [OverworldBiome.Volcano] = (0.04, 0.98)
    };

    public static double DistanceFromCenter(int worldX, int worldY) => DistanceFromCenter(worldX + 0.5, worldY + 0.5);

    public static double DistanceFromCenter(double worldX, double worldY)
    {
        var dx = worldX - Center;
        var dy = worldY - Center;
        return Math.Sqrt(dx * dx + dy * dy);
    }

    public static int LevelAt(OverworldBiome biome, double distance)
    {
        var (low, high) = Levels[biome];
        var reach = Math.Clamp(distance / MaxDistance, 0, 1);
        return (int)Math.Round(low + (high - low) * reach, MidpointRounding.AwayFromZero);
    }

    public static double WeightOf(OverworldBiome biome, double distance)
    {
        var (floor, peak) = Spread[biome];
        var reach = Math.Clamp(distance / MaxDistance, 0, 1);
        var gap = (reach - peak) / 0.17;
        return floor + Math.Exp(-gap * gap);
    }

    public static bool IsInsideWorld(int worldX, int worldY) =>
        worldX >= 0 && worldY >= 0 && worldX < WorldSize && worldY < WorldSize;
}
