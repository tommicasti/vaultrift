using Vaultrift.Engine.World;

namespace Vaultrift.Engine.Overworld;

public enum ZoneFeatureKind
{
    Pond,
    Ruins,
    StoneCircle,
    Camp,
    Graveyard,
    Grove
}

public sealed record ZoneFeature(ZoneFeatureKind Kind, Position At, int Radius, OverworldBiome Biome, IReadOnlyList<Position> Props);

public sealed record ZoneChest(Position At, bool Mimic);
