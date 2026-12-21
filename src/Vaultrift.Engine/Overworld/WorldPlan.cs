using Vaultrift.Engine.Randomness;

namespace Vaultrift.Engine.Overworld;

public sealed class WorldPlan
{
    private const int VillagesPerWorld = 5;

    private const int ShareStep = 6;

    private readonly Dictionary<ZoneCoord, OverworldBiome> _zoneBiomes;
    private readonly Dictionary<ZoneCoord, Dictionary<OverworldBiome, int>> _shares;

    public WorldPlan(ulong seed)
    {
        Seed = seed;
        Field = new BiomeField(seed);
        _shares = ZoneCoord.All().ToDictionary(zone => zone, Shares);
        _zoneBiomes = _shares.ToDictionary(pair => pair.Key, pair => pair.Value.MaxBy(share => share.Value).Key);
        _zoneBiomes[ZoneCoord.Start] = OverworldBiome.Forest;

        var random = new SeededRandom(seed ^ 0x5EED_0F_A17A85UL);
        var taken = new HashSet<ZoneCoord> { ZoneCoord.Start };
        var firstVillage = PickFirstVillage(random, taken);

        Altars = PickPerBiome(random, taken);
        Dungeons = PickPerBiome(random, taken);
        Rift = Pick(random, taken, OverworldBiome.Volcano);
        Villages = PickVillages(random, taken, firstVillage);
    }

    public ulong Seed { get; }

    public BiomeField Field { get; }

    public IReadOnlyDictionary<OverworldBiome, ZoneCoord> Altars { get; }

    public IReadOnlyDictionary<OverworldBiome, ZoneCoord> Dungeons { get; }

    public ZoneCoord Rift { get; }

    public IReadOnlyList<ZoneCoord> Villages { get; }

    public OverworldBiome BiomeOf(ZoneCoord zone) => _zoneBiomes[zone];

    public int LevelOf(ZoneCoord zone) => OverworldRules.LevelAt(_zoneBiomes[zone], OverworldRules.DistanceFromCenter(zone.CenterX, zone.CenterY));

    private Dictionary<OverworldBiome, ZoneCoord> PickPerBiome(IRandom random, HashSet<ZoneCoord> taken) =>
        Enum.GetValues<OverworldBiome>()
            .Where(biome => biome != OverworldBiome.Volcano)
            .ToDictionary(biome => biome, biome => Pick(random, taken, biome));

    public IReadOnlyList<ZoneSiteKind> LandmarksOf(ZoneCoord zone)
    {
        var landmarks = new List<ZoneSiteKind>();

        if (zone == ZoneCoord.Start)
            landmarks.Add(ZoneSiteKind.Spawn);
        if (Villages.Contains(zone))
            landmarks.Add(ZoneSiteKind.Merchant);
        if (Altars.Values.Contains(zone))
            landmarks.Add(ZoneSiteKind.Altar);
        if (Dungeons.Values.Contains(zone))
            landmarks.Add(ZoneSiteKind.Dungeon);
        if (Rift == zone)
            landmarks.Add(ZoneSiteKind.Rift);

        return landmarks;
    }

    public int ShareOf(ZoneCoord zone, OverworldBiome biome) => _shares[zone].GetValueOrDefault(biome);

    private Dictionary<OverworldBiome, int> Shares(ZoneCoord zone)
    {
        var shares = new Dictionary<OverworldBiome, int>();
        for (var y = ShareStep / 2; y < OverworldRules.ZoneSize; y += ShareStep)
            for (var x = ShareStep / 2; x < OverworldRules.ZoneSize; x += ShareStep)
            {
                var biome = Field.Sample(zone.OriginX + x, zone.OriginY + y).Primary;
                shares[biome] = shares.GetValueOrDefault(biome) + 1;
            }
        return shares;
    }

    private ZoneCoord Pick(IRandom random, HashSet<ZoneCoord> taken, OverworldBiome biome)
    {
        var candidates = _zoneBiomes.Where(pair => pair.Value == biome && !taken.Contains(pair.Key)).Select(pair => pair.Key).OrderBy(zone => zone.Index).ToList();

        if (candidates.Count == 0)
            candidates = _shares.Keys
                .Where(zone => !taken.Contains(zone) && ShareOf(zone, biome) > 0)
                .OrderByDescending(zone => ShareOf(zone, biome))
                .ThenBy(zone => zone.Index)
                .Take(1)
                .ToList();

        if (candidates.Count == 0)
            candidates = _shares.Keys.Where(zone => !taken.Contains(zone)).OrderBy(zone => zone.Index).ToList();

        var chosen = random.Pick(candidates);
        taken.Add(chosen);
        return chosen;
    }

    private ZoneCoord PickFirstVillage(IRandom random, HashSet<ZoneCoord> taken)
    {
        var nearStart = _zoneBiomes.Keys.Where(zone => zone.ChebyshevTo(ZoneCoord.Start) == 1).OrderBy(zone => zone.Index).ToList();
        var chosen = random.Pick(nearStart);
        taken.Add(chosen);
        return chosen;
    }

    private List<ZoneCoord> PickVillages(IRandom random, HashSet<ZoneCoord> taken, ZoneCoord firstVillage)
    {
        var villages = new List<ZoneCoord> { firstVillage };

        foreach (var biome in new[] { OverworldBiome.Swamp, OverworldBiome.Snow, OverworldBiome.Castle, OverworldBiome.Desert })
        {
            if (villages.Count == VillagesPerWorld)
                break;

            var candidates = _zoneBiomes
                .Where(pair => pair.Value == biome && !taken.Contains(pair.Key) && villages.All(village => village.ChebyshevTo(pair.Key) > 1))
                .Select(pair => pair.Key)
                .OrderBy(zone => zone.Index)
                .ToList();

            if (candidates.Count == 0)
                continue;

            var chosen = random.Pick(candidates);
            villages.Add(chosen);
            taken.Add(chosen);
        }

        return villages;
    }
}
