using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Randomness;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Levels;

namespace Vaultrift.Infrastructure.Overworld;

public static class OverworldPopulation
{
    public const int IdsPerZone = 1000;
    private const string MimicId = "mimic";
    public const int MinCampSize = 2;
    public const int MaxCampSize = 4;
    private const int CampRadius = 3;

    public static IReadOnlyList<Enemy> Spawn(Zone zone, ulong seed) => [.. SpawnCamps(zone, seed).SelectMany(camp => camp)];

    public static IReadOnlyList<IReadOnlyList<Enemy>> SpawnCamps(Zone zone, ulong seed, int generation = 0)
    {
        ArgumentNullException.ThrowIfNull(zone);
        ArgumentOutOfRangeException.ThrowIfNegative(generation);

        var random = new SeededRandom(seed ^ ((ulong)(zone.Coord.Index + 1) * 0xA24BAED4963EE407UL) ^ ((ulong)generation * 0x9E3779B97F4A7C15UL));
        var camps = new List<IReadOnlyList<Enemy>>();
        var taken = new HashSet<Position>();
        var nextId = (zone.Coord.Index + 1) * IdsPerZone;

        var groups = zone.Camps.Select(camp => (Spot: camp, Lone: false)).Concat(zone.Strays.Select(stray => (Spot: stray, Lone: true)));

        foreach (var (camp, lone) in groups)
        {
            var biome = zone.BiomeAt(camp);
            var monsters = OverworldCatalog.MonstersOf(biome);
            var level = LevelOf(zone, camp);
            var size = lone ? 1 : random.Next(MinCampSize, MaxCampSize + 1);
            var enemies = new List<Enemy>();

            for (var index = 0; index < size; index++)
            {
                if (FreeTileNear(zone.Map, camp, taken, random) is not { } at)
                    break;

                taken.Add(at);
                var kind = BestiaryCatalog.Get(random.Pick(monsters));
                enemies.Add(new Enemy(nextId++, at, kind, RollRarity(random, level), level));
            }

            camps.Add(enemies);
        }

        if (Herd(zone, random, taken, ref nextId) is { Count: > 0 } herd)
            camps.Add(herd);

        return camps;
    }

    public const int MinHerd = 2;
    public const int MaxHerd = 4;

    public static string? AnimalOf(OverworldBiome biome) => biome switch
    {
        OverworldBiome.Forest or OverworldBiome.Snow or OverworldBiome.Castle => "deer",
        OverworldBiome.Swamp or OverworldBiome.Desert => "sand-crab",
        _ => null
    };

    private static List<Enemy> Herd(Zone zone, IRandom random, HashSet<Position> taken, ref int nextId)
    {
        var herd = new List<Enemy>();

        for (var attempt = 0; attempt < 40; attempt++)
        {
            var center = new Position(4 + random.Next(0, OverworldRules.ZoneSize - 8), 4 + random.Next(0, OverworldRules.ZoneSize - 8));

            if (!zone.Map.IsWalkable(center) || zone.Map.IsWater(center) || zone.Camps.Any(camp => Math.Abs(camp.X - center.X) + Math.Abs(camp.Y - center.Y) < 10)
                || Math.Abs(center.X - OverworldRules.ZoneSize / 2) + Math.Abs(center.Y - OverworldRules.ZoneSize / 2) <= ZoneGenerator.SafeRadius + 4)
                continue;

            if (AnimalOf(zone.BiomeAt(center)) is not { } animal)
                return herd;

            var level = Math.Max(1, LevelOf(zone, center) - 2);
            var size = random.Next(MinHerd, MaxHerd + 1);

            for (var index = 0; index < size; index++)
            {
                if (FreeTileNear(zone.Map, center, taken, random) is not { } at)
                    break;

                taken.Add(at);
                herd.Add(new Enemy(nextId++, at, BestiaryCatalog.Get(animal), Rarity.Common, level));
            }

            return herd;
        }

        return herd;
    }

    public const int LevelReach = 3;

    public static int LevelOf(Zone zone, Position at)
    {
        ArgumentNullException.ThrowIfNull(zone);
        var local = OverworldRules.LevelAt(zone.BiomeAt(at), OverworldRules.DistanceFromCenter(zone.Coord.OriginX + at.X, zone.Coord.OriginY + at.Y));
        return Math.Min(local, zone.Level + LevelReach);
    }

    public static Enemy Mimic(Zone zone, int chest)
    {
        ArgumentNullException.ThrowIfNull(zone);

        var at = zone.Chests[chest].At;
        var level = LevelOf(zone, at);
        return new Enemy((zone.Coord.Index + 1) * IdsPerZone + OverworldPlaces.MimicIdOffset + chest, at, BestiaryCatalog.Get(MimicId), Rarity.Rare, level);
    }

    private static Position? FreeTileNear(DungeonMap map, Position camp, HashSet<Position> taken, IRandom random)
    {
        for (var attempt = 0; attempt < 24; attempt++)
        {
            var at = new Position(camp.X + random.Next(-CampRadius, CampRadius + 1), camp.Y + random.Next(-CampRadius, CampRadius + 1));
            if (map.IsWalkable(at) && !map.IsLava(at) && !map.IsWater(at) && !taken.Contains(at))
                return at;
        }

        return null;
    }

    internal static Rarity RollRarity(IRandom random, int level)
    {
        var roll = random.NextDouble();
        var floor = OverworldCatalog.FloorOf(level);

        foreach (var rarity in new[] { Rarity.Legendary, Rarity.Epic, Rarity.Rare })
        {
            var chance = VaultFloors.MonsterRarityChance(rarity, floor);
            if (roll < chance)
                return rarity;
            roll -= chance;
        }

        return Rarity.Common;
    }
}
