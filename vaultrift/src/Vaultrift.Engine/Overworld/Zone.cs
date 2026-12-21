using Vaultrift.Engine.World;

namespace Vaultrift.Engine.Overworld;

public sealed class Zone
{
    private readonly OverworldBiome[,] _biomes;

    public Zone(ZoneCoord coord, DungeonMap map, OverworldBiome[,] biomes, OverworldBiome biome, int level, IReadOnlyList<ZoneSite> sites, IReadOnlyList<Position> camps,
        IReadOnlyList<Position>? strays = null, IReadOnlyList<ZoneFeature>? features = null, IReadOnlyList<ZoneChest>? chests = null)
    {
        ArgumentNullException.ThrowIfNull(map);
        ArgumentNullException.ThrowIfNull(biomes);
        ArgumentNullException.ThrowIfNull(sites);
        ArgumentNullException.ThrowIfNull(camps);

        Coord = coord;
        Map = map;
        _biomes = (OverworldBiome[,])biomes.Clone();
        Biome = biome;
        Level = level;
        Sites = sites;
        Camps = camps;
        Strays = strays ?? [];
        Features = features ?? [];
        Chests = chests ?? [];
    }

    public ZoneCoord Coord { get; }

    public DungeonMap Map { get; }

    public OverworldBiome Biome { get; }

    public int Level { get; }

    public IReadOnlyList<ZoneSite> Sites { get; }

    public IReadOnlyList<Position> Camps { get; }

    public IReadOnlyList<Position> Strays { get; }

    public IReadOnlyList<ZoneFeature> Features { get; }

    public IReadOnlyList<ZoneChest> Chests { get; }

    public bool IsSafe => Sites.Any(site => site.Kind is ZoneSiteKind.Merchant or ZoneSiteKind.Spawn);

    public OverworldBiome BiomeAt(Position position) => _biomes[position.Y, position.X];

    public ZoneSite? Find(ZoneSiteKind kind) => Sites.FirstOrDefault(site => site.Kind == kind);
}
