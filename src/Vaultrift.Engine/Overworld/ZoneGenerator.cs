using Vaultrift.Engine.World;

namespace Vaultrift.Engine.Overworld;

public static class ZoneGenerator
{
    public const int SafeRadius = 10;
    private const int Size = OverworldRules.ZoneSize;
    private const int Mid = Size / 2;
    private const int PathHalfWidth = 1;
    private const int PathWander = 6;
    private const int CampSpacing = 10;
    private const int SiteSpacing = 8;
    private const int StraySpacing = 6;
    private const int FeatureMargin = 8;
    private const int FeatureSpacing = 4;
    private const int ShrineRadius = 2;

    public static Zone Generate(WorldPlan plan, ZoneCoord coord, bool volcanoSealed = false)
    {
        ArgumentNullException.ThrowIfNull(plan);

        if (!coord.IsInsideWorld)
            throw new ArgumentOutOfRangeException(nameof(coord), coord, "The zone is outside the world.");

        var seed = plan.Seed;
        var tiles = new TileType[Size, Size];
        var biomes = new OverworldBiome[Size, Size];

        for (var y = 0; y < Size; y++)
        {
            for (var x = 0; x < Size; x++)
            {
                var worldX = coord.OriginX + x;
                var worldY = coord.OriginY + y;
                var biome = plan.Field.BiomeAt(worldX, worldY);
                biomes[y, x] = biome;
                tiles[y, x] = IsWorldEdge(worldX, worldY) ? TileType.Wall : Terrain(seed, biome, worldX, worldY);
            }
        }

        CarvePaths(seed, coord, tiles);
        Clear(tiles, new Position(Mid, Mid), 2);

        var sites = PlaceSites(plan, coord, tiles, biomes);
        foreach (var site in sites)
        {
            Clear(tiles, site.At, site.Kind is ZoneSiteKind.Altar or ZoneSiteKind.Dungeon or ZoneSiteKind.Rift ? 4 : 3);
            CarveTo(tiles, site.At, new Position(Mid, Mid));
        }

        var safe = sites.Any(site => site.Kind is ZoneSiteKind.Merchant or ZoneSiteKind.Spawn);
        var (features, chests, guards) = PlaceFeatures(seed, coord, tiles, biomes, sites, safe);
        CarvePaths(seed, coord, tiles);
        features = features.Select(feature => feature with { Props = feature.Props.Where(prop => tiles[prop.Y, prop.X] == TileType.Wall).ToList() }).ToList();

        var map = new DungeonMap(tiles);
        var reachable = Reachable(map, new Position(Mid, Mid));
        chests = chests.Where(chest => reachable.Contains(chest.At)).ToList();
        var camps = PlaceCamps(seed, coord, map, sites, reachable, features, guards);
        var strays = PlaceStrays(seed, coord, map, sites, camps, reachable, features);

        if (volcanoSealed && Seal(plan, coord, tiles, biomes))
        {
            map = new DungeonMap(tiles);
            chests = chests.Where(chest => map.IsWalkable(chest.At)).ToList();
        }

        return new Zone(coord, map, biomes, plan.BiomeOf(coord), plan.LevelOf(coord), sites, camps, strays, features, chests);
    }

    private static bool Seal(WorldPlan plan, ZoneCoord coord, TileType[,] tiles, OverworldBiome[,] biomes)
    {
        var sealedAny = false;

        for (var y = 0; y < Size; y++)
        {
            for (var x = 0; x < Size; x++)
            {
                if (biomes[y, x] != OverworldBiome.Volcano || tiles[y, x] == TileType.Wall)
                    continue;

                if (TouchesOtherBiome(plan, coord.OriginX + x, coord.OriginY + y))
                {
                    tiles[y, x] = TileType.Veil;
                    sealedAny = true;
                }
            }
        }

        return sealedAny;
    }

    private static bool TouchesOtherBiome(WorldPlan plan, int worldX, int worldY)
    {
        for (var dy = -1; dy <= 1; dy++)
        {
            for (var dx = -1; dx <= 1; dx++)
            {
                var x = worldX + dx;
                var y = worldY + dy;
                if ((dx != 0 || dy != 0) && OverworldRules.IsInsideWorld(x, y) && plan.Field.BiomeAt(x, y) != OverworldBiome.Volcano)
                    return true;
            }
        }

        return false;
    }

    private static bool IsWorldEdge(int worldX, int worldY) =>
        worldX == 0 || worldY == 0 || worldX == OverworldRules.WorldSize - 1 || worldY == OverworldRules.WorldSize - 1;

    private static TileType Woods(double speck, double density) => speck < density ? TileType.Obstacle : TileType.Floor;

    private static TileType Terrain(ulong seed, OverworldBiome biome, int worldX, int worldY)
    {
        var clumps = WorldNoise.Fractal(seed, worldX * 0.09, worldY * 0.09, 11);
        var speck = WorldNoise.Hash(seed, worldX, worldY, 13);

        return biome switch
        {
            OverworldBiome.Forest => clumps > 0.56 ? Woods(speck, 0.26) : speck > 0.975 ? TileType.Obstacle : TileType.Floor,
            OverworldBiome.Swamp => WorldNoise.Fractal(seed, worldX * 0.07, worldY * 0.07, 21) > 0.6 ? TileType.Water
                : clumps > 0.64 ? Woods(speck, 0.2) : speck > 0.975 ? TileType.Obstacle : TileType.Floor,
            OverworldBiome.Snow => clumps > 0.6 ? Woods(speck, 0.24) : speck > 0.975 ? TileType.Obstacle : TileType.Floor,
            OverworldBiome.Castle => IsRuinedWall(seed, worldX, worldY) ? TileType.Wall : speck > 0.985 ? TileType.Obstacle : TileType.Floor,
            OverworldBiome.Desert => clumps > 0.73 || speck > 0.988 ? TileType.Obstacle : TileType.Floor,
            _ => IsLavaRiver(seed, worldX, worldY) ? TileType.Lava : clumps > 0.7 || speck > 0.98 ? TileType.Obstacle : TileType.Floor
        };
    }

    private static bool IsRuinedWall(ulong seed, int worldX, int worldY)
    {
        const int block = 18;
        var onLine = worldX % block == 0 || worldY % block == 0;
        return onLine && WorldNoise.Fractal(seed, worldX * 0.15, worldY * 0.15, 31) > 0.45 && WorldNoise.Hash(seed, worldX, worldY, 32) > 0.2;
    }

    private static bool IsLavaRiver(ulong seed, int worldX, int worldY)
    {
        var flow = WorldNoise.Fractal(seed, worldX * 0.035, worldY * 0.035, 41, 2);
        return Math.Abs(flow - 0.5) < 0.022;
    }

    private static void CarvePaths(ulong seed, ZoneCoord coord, TileType[,] tiles)
    {
        var neighbours = new[] { (0, -1), (0, 1), (-1, 0), (1, 0) };

        foreach (var (dx, dy) in neighbours)
        {
            if (!new ZoneCoord(coord.X + dx, coord.Y + dy).IsInsideWorld)
                continue;

            for (var step = 0; step <= Mid; step++)
            {
                var along = Mid + (dx + dy) * step;
                if (along < 0 || along >= Size)
                    continue;

                var taper = Math.Sin(Math.PI * step / Mid);
                var wander = (int)Math.Round((WorldNoise.Value(seed, (coord.Index * 4 + (dx + 1) * 2 + dy + 1) * 7.0, step * 0.12, 51) - 0.5) * 2 * PathWander * taper);
                var across = Math.Clamp(Mid + wander, 1, Size - 2);

                for (var side = -PathHalfWidth; side <= PathHalfWidth; side++)
                {
                    var x = dx != 0 ? along : across + side;
                    var y = dx != 0 ? across + side : along;
                    if ((tiles[y, x] != TileType.Wall || !IsBorderWall(coord, x, y)) && tiles[y, x] != TileType.Water)
                        tiles[y, x] = TileType.Floor;
                }
            }
        }
    }

    private static bool IsBorderWall(ZoneCoord coord, int x, int y) => IsWorldEdge(coord.OriginX + x, coord.OriginY + y);

    private static List<ZoneSite> PlaceSites(WorldPlan plan, ZoneCoord coord, TileType[,] tiles, OverworldBiome[,] biomes)
    {
        var sites = new List<ZoneSite>();
        var biome = plan.BiomeOf(coord);
        var center = new Position(Mid, Mid);

        if (coord == ZoneCoord.Start)
        {
            sites.Add(new ZoneSite(ZoneSiteKind.Campfire, center, biome));
            sites.Add(new ZoneSite(ZoneSiteKind.Spawn, new Position(Mid, Mid + 2), biome));
            sites.Add(new ZoneSite(ZoneSiteKind.Bed, new Position(Mid - 3, Mid - 2), biome));
            sites.Add(new ZoneSite(ZoneSiteKind.PowerStone, new Position(Mid + 3, Mid - 2), biome));
        }

        if (plan.Villages.Contains(coord))
        {
            sites.Add(new ZoneSite(ZoneSiteKind.Merchant, new Position(Mid - 4, Mid), biome));
            sites.Add(new ZoneSite(ZoneSiteKind.Deposit, new Position(Mid + 4, Mid), biome));
            sites.Add(new ZoneSite(ZoneSiteKind.Bed, new Position(Mid, Mid - 4), biome));
            sites.Add(new ZoneSite(ZoneSiteKind.PowerStone, new Position(Mid, Mid + 4), biome));
        }

        foreach (var (altarBiome, zone) in plan.Altars)
            if (zone == coord)
                sites.Add(new ZoneSite(ZoneSiteKind.Altar, SpotIn(biomes, altarBiome, Offset(plan.Seed, coord, 61)), altarBiome));

        foreach (var (dungeonBiome, zone) in plan.Dungeons)
            if (zone == coord)
                sites.Add(new ZoneSite(ZoneSiteKind.Dungeon, SpotIn(biomes, dungeonBiome, Offset(plan.Seed, coord, 71)), dungeonBiome));

        if (plan.Rift == coord)
            sites.Add(new ZoneSite(ZoneSiteKind.Rift, SpotIn(biomes, OverworldBiome.Volcano, Offset(plan.Seed, coord, 81)), OverworldBiome.Volcano));

        return sites;
    }

    private static (List<ZoneFeature> Features, List<ZoneChest> Chests, List<Position> Guards) PlaceFeatures(
        ulong seed, ZoneCoord coord, TileType[,] tiles, OverworldBiome[,] biomes, List<ZoneSite> sites, bool safe)
    {
        var features = new List<ZoneFeature>();
        var chests = new List<ZoneChest>();
        var guards = new List<Position>();
        var center = new Position(Mid, Mid);
        var wanted = safe ? 1 + (int)(WorldNoise.Hash(seed, coord.X, coord.Y, 101) * 2) : 2 + (int)(WorldNoise.Hash(seed, coord.X, coord.Y, 102) * 3);
        var placed = 0;
        var shrine = false;

        for (var attempt = 0; attempt < 300 && placed < wanted; attempt++)
        {
            var at = new Position(
                FeatureMargin + (int)(WorldNoise.Hash(seed, coord.Index, attempt, 103) * (Size - FeatureMargin * 2)),
                FeatureMargin + (int)(WorldNoise.Hash(seed, coord.Index, attempt, 104) * (Size - FeatureMargin * 2)));
            var biome = biomes[at.Y, at.X];
            var kinds = FeatureKindsOf(biome);
            var pick = (int)(WorldNoise.Hash(seed, coord.Index, attempt, 105) * (kinds.Length + 1));
            var isShrine = pick == kinds.Length;

            if (isShrine && shrine)
                continue;

            var kind = isShrine ? ZoneFeatureKind.Grove : kinds[pick];

            if (!isShrine && features.Any(feature => feature.Kind == kind))
                continue;
            if (!isShrine && safe && kind is ZoneFeatureKind.Ruins or ZoneFeatureKind.Camp or ZoneFeatureKind.Graveyard)
                continue;

            var radius = isShrine ? ShrineRadius : kind == ZoneFeatureKind.Pond ? 4 + (int)(WorldNoise.Hash(seed, coord.Index, attempt, 106) * 3) : 3;
            var keepOut = safe ? SafeRadius + radius + 2 : radius + 5;

            if (kind == ZoneFeatureKind.Pond && biome == OverworldBiome.Volcano
                && (Math.Abs(at.X - Mid) <= PathWander + radius + 2 || Math.Abs(at.Y - Mid) <= PathWander + radius + 2))
                continue;

            if (Distance(at, center) < keepOut)
                continue;
            if (sites.Any(site => Distance(at, site.At) < radius + SiteSpacing))
                continue;
            if (features.Any(feature => Distance(at, feature.At) < radius + feature.Radius + FeatureSpacing))
                continue;

            var salt = coord.Index * 977 + attempt;
            Clear(tiles, at, radius + 1);

            if (isShrine)
            {
                sites.Add(new ZoneSite(ZoneSiteKind.Shrine, at, biome));
                CarveTo(tiles, at, center);
                shrine = true;
                placed++;
                continue;
            }

            var props = Stamp(seed, salt, kind, at, radius, biome, tiles, chests, guards, center, safe);
            features.Add(new ZoneFeature(kind, at, radius, biome, props));
            placed++;
        }

        foreach (var prop in features.SelectMany(feature => feature.Props))
            tiles[prop.Y, prop.X] = TileType.Wall;

        return (features, chests, guards);
    }

    private static ZoneFeatureKind[] FeatureKindsOf(OverworldBiome biome) => biome switch
    {
        OverworldBiome.Forest => [ZoneFeatureKind.Pond, ZoneFeatureKind.Grove, ZoneFeatureKind.StoneCircle, ZoneFeatureKind.Camp, ZoneFeatureKind.Ruins],
        OverworldBiome.Swamp => [ZoneFeatureKind.Pond, ZoneFeatureKind.Grove, ZoneFeatureKind.Graveyard, ZoneFeatureKind.Ruins],
        OverworldBiome.Snow => [ZoneFeatureKind.Pond, ZoneFeatureKind.StoneCircle, ZoneFeatureKind.Camp, ZoneFeatureKind.Ruins],
        OverworldBiome.Castle => [ZoneFeatureKind.Graveyard, ZoneFeatureKind.Ruins, ZoneFeatureKind.Camp],
        OverworldBiome.Desert => [ZoneFeatureKind.Pond, ZoneFeatureKind.Ruins, ZoneFeatureKind.Camp],
        _ => [ZoneFeatureKind.Pond, ZoneFeatureKind.Ruins]
    };

    private static List<Position> Stamp(ulong seed, int salt, ZoneFeatureKind kind, Position at, int radius, OverworldBiome biome, TileType[,] tiles,
        List<ZoneChest> chests, List<Position> guards, Position center, bool safe)
    {
        var props = new List<Position>();
        var guarded = !safe && WorldNoise.Hash(seed, salt, 0, 111) < 0.65;

        switch (kind)
        {
            case ZoneFeatureKind.Pond:
                var liquid = biome == OverworldBiome.Volcano ? TileType.Lava : TileType.Water;
                for (var dy = -radius; dy <= radius; dy++)
                    for (var dx = -radius; dx <= radius; dx++)
                        if (dx * dx + dy * dy <= radius * radius * (0.55 + WorldNoise.Hash(seed, at.X + dx, at.Y + dy, 112) * 0.45))
                            tiles[at.Y + dy, at.X + dx] = liquid;
                break;

            case ZoneFeatureKind.Ruins:
                var door = DoorSide(at, center);
                for (var dy = -radius; dy <= radius; dy++)
                    for (var dx = -radius; dx <= radius; dx++)
                    {
                        var edge = Math.Abs(dx) == radius || Math.Abs(dy) == radius;
                        var doorway = (dx, dy) == (door.X * radius, door.Y * radius) || (dx, dy) == (door.X * radius + door.Y, door.Y * radius + door.X);
                        if (edge && !doorway && WorldNoise.Hash(seed, at.X + dx, at.Y + dy, 113) > 0.3)
                            tiles[at.Y + dy, at.X + dx] = TileType.Wall;
                    }
                chests.Add(new ZoneChest(at, false));
                if (guarded)
                    guards.Add(at with { Y = at.Y + 1 });
                break;

            case ZoneFeatureKind.StoneCircle:
                const int stones = 7;
                var turn = WorldNoise.Hash(seed, salt, 0, 114) * Math.PI * 2;
                for (var stone = 0; stone < stones; stone++)
                {
                    var angle = turn + stone * Math.PI * 2 / stones;
                    var tile = new Position(at.X + (int)Math.Round(Math.Cos(angle) * radius), at.Y + (int)Math.Round(Math.Sin(angle) * radius));
                    if (props.Contains(tile))
                        continue;
                    tiles[tile.Y, tile.X] = TileType.Wall;
                    props.Add(tile);
                }
                chests.Add(new ZoneChest(at, false));
                break;

            case ZoneFeatureKind.Camp:
                foreach (var tent in new[] { new Position(at.X - 2, at.Y - 1), new Position(at.X + 2, at.Y - 1), new Position(at.X, at.Y - 2) })
                {
                    tiles[tent.Y, tent.X] = TileType.Wall;
                    props.Add(tent);
                }
                chests.Add(new ZoneChest(at with { Y = at.Y + 2 }, false));
                if (guarded && WorldNoise.Hash(seed, salt, 0, 115) < 0.6)
                    guards.Add(at with { Y = at.Y + 1 });
                break;

            case ZoneFeatureKind.Graveyard:
                foreach (var dx in new[] { -2, 0, 2 })
                    foreach (var dy in new[] { -1, 1 })
                    {
                        var grave = new Position(at.X + dx, at.Y + dy);
                        tiles[grave.Y, grave.X] = TileType.Wall;
                        props.Add(grave);
                    }
                chests.Add(new ZoneChest(at with { Y = at.Y - 3 }, WorldNoise.Hash(seed, salt, 0, 116) < 0.35));
                if (guarded)
                    guards.Add(at with { Y = at.Y + 3 });
                break;
        }

        CarveTo(tiles, Edge(at, radius + 2, center), center);
        return props;
    }

    private static Position DoorSide(Position at, Position center)
    {
        var dx = center.X - at.X;
        var dy = center.Y - at.Y;
        return Math.Abs(dx) >= Math.Abs(dy) ? new Position(Math.Sign(dx), 0) : new Position(0, Math.Sign(dy));
    }

    private static Position Edge(Position at, int distance, Position center)
    {
        var side = DoorSide(at, center);
        return new Position(Math.Clamp(at.X + side.X * distance, 1, Size - 2), Math.Clamp(at.Y + side.Y * distance, 1, Size - 2));
    }

    private static Position SpotIn(OverworldBiome[,] biomes, OverworldBiome biome, Position preferred)
    {
        const int margin = 6;
        Position? best = null;
        var bestDistance = double.MaxValue;

        for (var y = margin; y < Size - margin; y++)
            for (var x = margin; x < Size - margin; x++)
            {
                if (biomes[y, x] != biome)
                    continue;

                var distance = Distance(new Position(x, y), preferred);
                if (distance < bestDistance)
                {
                    bestDistance = distance;
                    best = new Position(x, y);
                }
            }

        return best ?? preferred;
    }

    private static Position Offset(ulong seed, ZoneCoord coord, int salt)
    {
        var angle = WorldNoise.Hash(seed, coord.X, coord.Y, salt) * Math.PI * 2;
        var radius = 12 + WorldNoise.Hash(seed, coord.X, coord.Y, salt + 1) * 8;
        return new Position(Mid + (int)Math.Round(Math.Cos(angle) * radius), Mid + (int)Math.Round(Math.Sin(angle) * radius));
    }

    private static void Clear(TileType[,] tiles, Position at, int radius)
    {
        for (var y = at.Y - radius; y <= at.Y + radius; y++)
            for (var x = at.X - radius; x <= at.X + radius; x++)
                if (x > 0 && y > 0 && x < Size - 1 && y < Size - 1 && (x - at.X) * (x - at.X) + (y - at.Y) * (y - at.Y) <= radius * radius + 1)
                    tiles[y, x] = TileType.Floor;
    }

    private static void CarveTo(TileType[,] tiles, Position from, Position to)
    {
        var x = from.X;
        var y = from.Y;

        while (x != to.X || y != to.Y)
        {
            for (var oy = -PathHalfWidth; oy <= PathHalfWidth; oy++)
                for (var ox = -PathHalfWidth; ox <= PathHalfWidth; ox++)
                    if (x + ox > 0 && y + oy > 0 && x + ox < Size - 1 && y + oy < Size - 1 && tiles[y + oy, x + ox] != TileType.Water)
                        tiles[y + oy, x + ox] = TileType.Floor;

            if (x != to.X)
                x += Math.Sign(to.X - x);
            else
                y += Math.Sign(to.Y - y);
        }
    }

    public static HashSet<Position> Reachable(DungeonMap map, Position from)
    {
        ArgumentNullException.ThrowIfNull(map);

        var seen = new HashSet<Position>();
        if (!map.IsWalkable(from))
            return seen;

        var queue = new Queue<Position>();
        queue.Enqueue(from);
        seen.Add(from);

        while (queue.Count > 0)
        {
            var at = queue.Dequeue();
            foreach (var direction in Enum.GetValues<Direction>())
            {
                var next = at.Move(direction);
                if (map.IsWalkable(next) && !map.IsLava(next) && seen.Add(next))
                    queue.Enqueue(next);
            }
        }

        return seen;
    }

    private static List<Position> PlaceCamps(ulong seed, ZoneCoord coord, DungeonMap map, IReadOnlyList<ZoneSite> sites, HashSet<Position> reachable,
        IReadOnlyList<ZoneFeature> features, IReadOnlyList<Position> guards)
    {
        var camps = guards.Where(guard => reachable.Contains(guard) && !map.IsWater(guard)).ToList();
        var safe = sites.Any(site => site.Kind is ZoneSiteKind.Merchant or ZoneSiteKind.Spawn);
        var wanted = camps.Count + (safe ? 2 : 3 + (int)(WorldNoise.Hash(seed, coord.X, coord.Y, 91) * 3));

        for (var attempt = 0; attempt < 400 && camps.Count < wanted; attempt++)
        {
            var at = new Position(
                3 + (int)(WorldNoise.Hash(seed, coord.Index, attempt, 92) * (Size - 6)),
                3 + (int)(WorldNoise.Hash(seed, coord.Index, attempt, 93) * (Size - 6)));

            if (!reachable.Contains(at) || map.IsWater(at))
                continue;
            if (safe && Distance(at, new Position(Mid, Mid)) < SafeRadius + 6)
                continue;
            if (sites.Any(site => Distance(at, site.At) < SiteSpacing) || camps.Any(camp => Distance(at, camp) < CampSpacing))
                continue;
            if (features.Any(feature => Distance(at, feature.At) < feature.Radius + FeatureSpacing))
                continue;

            camps.Add(at);
        }

        return camps;
    }

    private static List<Position> PlaceStrays(ulong seed, ZoneCoord coord, DungeonMap map, IReadOnlyList<ZoneSite> sites, List<Position> camps, HashSet<Position> reachable,
        IReadOnlyList<ZoneFeature> features)
    {
        var strays = new List<Position>();
        var safe = sites.Any(site => site.Kind is ZoneSiteKind.Merchant or ZoneSiteKind.Spawn);
        var wanted = safe ? 1 + (int)(WorldNoise.Hash(seed, coord.X, coord.Y, 94) * 2) : 3 + (int)(WorldNoise.Hash(seed, coord.X, coord.Y, 95) * 4);

        for (var attempt = 0; attempt < 400 && strays.Count < wanted; attempt++)
        {
            var at = new Position(
                2 + (int)(WorldNoise.Hash(seed, coord.Index, attempt, 96) * (Size - 4)),
                2 + (int)(WorldNoise.Hash(seed, coord.Index, attempt, 97) * (Size - 4)));

            if (!reachable.Contains(at) || map.IsWater(at))
                continue;
            if (safe && Distance(at, new Position(Mid, Mid)) < SafeRadius + 4)
                continue;
            if (sites.Any(site => Distance(at, site.At) < StraySpacing) || camps.Any(camp => Distance(at, camp) < StraySpacing)
                || strays.Any(stray => Distance(at, stray) < StraySpacing)
                || features.Any(feature => Distance(at, feature.At) < feature.Radius + 2))
                continue;

            strays.Add(at);
        }

        return strays;
    }

    private static double Distance(Position a, Position b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));
}
