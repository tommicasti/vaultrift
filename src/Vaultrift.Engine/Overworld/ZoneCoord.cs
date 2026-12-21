namespace Vaultrift.Engine.Overworld;

public readonly record struct ZoneCoord(int X, int Y)
{
    public static ZoneCoord Start { get; } = new(OverworldRules.StartZone, OverworldRules.StartZone);

    public bool IsInsideWorld => X >= 0 && Y >= 0 && X < OverworldRules.ZonesPerSide && Y < OverworldRules.ZonesPerSide;

    public int Index => Y * OverworldRules.ZonesPerSide + X;

    public int OriginX => X * OverworldRules.ZoneSize;

    public int OriginY => Y * OverworldRules.ZoneSize;

    public int CenterX => OriginX + OverworldRules.ZoneSize / 2;

    public int CenterY => OriginY + OverworldRules.ZoneSize / 2;

    public int ChebyshevTo(ZoneCoord other) => Math.Max(Math.Abs(X - other.X), Math.Abs(Y - other.Y));

    public static IEnumerable<ZoneCoord> All()
    {
        for (var y = 0; y < OverworldRules.ZonesPerSide; y++)
            for (var x = 0; x < OverworldRules.ZonesPerSide; x++)
                yield return new ZoneCoord(x, y);
    }
}
