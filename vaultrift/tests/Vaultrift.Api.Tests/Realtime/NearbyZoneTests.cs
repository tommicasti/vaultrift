using Vaultrift.Api.Realtime;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Accounts;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Overworld;
using Vaultrift.Infrastructure.Persistence;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Api.Tests.Realtime;

public sealed class NearbyZoneTests
{
    private const string Connection = "probe";
    private static readonly DateTimeOffset Now = new(2026, 12, 14, 12, 0, 0, TimeSpan.Zero);
    private static readonly (int Dx, int Dy)[] Sides = [(1, 0), (-1, 0), (0, 1), (0, -1)];

    [Fact]
    public void NearbyIdsNeverCollideForRealMonsterIds()
    {
        var largest = (OverworldRules.ZonesPerSide * OverworldRules.ZonesPerSide + 1) * OverworldPopulation.IdsPerZone;
        var ids = new HashSet<int>();

        foreach (var (dx, dy) in Sides.Concat([(-1, -1), (1, -1), (-1, 1), (1, 1)]))
            foreach (var id in new[] { 1, LiveRules.FirstSpawnedMonsterId, largest, LiveRules.FirstSpawnedMonsterId + largest })
            {
                var encoded = OverworldRoom.NearbyId(dx, dy, id);
                Assert.True(encoded < 0);
                Assert.True(ids.Add(encoded));
                Assert.Equal((dx, dy, id), Decode(encoded));
            }
    }

    [Theory]
    [InlineData(42UL)]
    [InlineData(2026UL)]
    [InlineData(7UL)]
    public void MonstersOfTheNextZonesAreSentWhereTheyReallyStand(ulong seed)
    {
        var (room, _) = Open(seed);
        var size = OverworldRules.ZoneSize;
        var here = new ZoneCoord(OverworldRules.StartZone, OverworldRules.StartZone);
        var seen = 0;

        foreach (var (dx, dy) in Sides)
        {
            var at = new Vector(dx > 0 ? size - 4 : dx < 0 ? 3 : size / 2, dy > 0 ? size - 4 : dy < 0 ? 3 : size / 2);
            room.Teleport(Connection, here, at);
            var known = Watch(room, 40);

            var expected = room.MonstersAround(here)
                .Where(monster => monster.Zone != here)
                .Select(monster => (
                    Id: OverworldRoom.NearbyId(monster.Zone.X - here.X, monster.Zone.Y - here.Y, monster.Id),
                    X: monster.Position.X + (monster.Zone.X - here.X) * size,
                    Y: monster.Position.Y + (monster.Zone.Y - here.Y) * size))
                .Where(monster => Outside(monster.X, monster.Y) < OverworldRoom.WatchReach)
                .ToDictionary(monster => monster.Id);
            var nearby = known.Values.Where(monster => monster.Id < 0).ToDictionary(monster => monster.Id);

            Assert.Equal(expected.Keys.Order(), nearby.Keys.Order());
            foreach (var (id, monster) in nearby)
            {
                Assert.InRange(monster.X, expected[id].X - 0.01, expected[id].X + 0.01);
                Assert.InRange(monster.Y, expected[id].Y - 0.01, expected[id].Y + 0.01);
            }

            seen += nearby.Count;
        }

        Assert.True(seen > 0, "No monster of a neighbouring zone was ever sent.");
    }

    [Fact]
    public void WatchingANeighbourDoesNotVisitItAndCrossingKeepsItsMonsters()
    {
        var (room, world) = Open(42);
        var size = OverworldRules.ZoneSize;
        var last = size - 1;
        var here = new ZoneCoord(OverworldRules.StartZone, OverworldRules.StartZone);
        var crossed = false;

        foreach (var (dx, dy) in Sides)
        {
            var there = new ZoneCoord(here.X + dx, here.Y + dy);
            var lane = Enumerable.Range(4, last - 8).FirstOrDefault(lane => Enumerable.Range(0, 6).All(depth =>
                Walkable(world.ZoneAt(here).Map, dx != 0 ? new Position(dx > 0 ? last - depth : depth, lane) : new Position(lane, dy > 0 ? last - depth : depth))
                && Walkable(world.ZoneAt(there).Map, dx != 0 ? new Position(dx > 0 ? depth : last - depth, lane) : new Position(lane, dy > 0 ? depth : last - depth))));

            if (lane == 0 || world.HasVisited(there))
                continue;

            var start = dx != 0 ? new Vector(dx > 0 ? last - 3 : 3, lane) : new Vector(lane, dy > 0 ? last - 3 : 3);
            room.Teleport(Connection, here, start);
            var before = Watch(room, 40);

            Assert.Contains(there, room.OpenZones());
            Assert.False(world.HasVisited(there));

            room.SetInput(Connection, HeroInput.Of(dx, dy, false), Now);
            var after = new Dictionary<int, LiveMonsterView>();
            for (var tick = 0; tick < LiveRules.TicksPerSecond * 4 && room.Locate(Connection)?.Zone != there; tick++)
                Follow(after, room.Advance(1));
            room.SetInput(Connection, HeroInput.Idle, Now);
            Follow(after, room.Advance(1));

            Assert.Equal(there, room.Locate(Connection)?.Zone);
            Assert.True(world.HasVisited(there));

            var kept = 0;
            foreach (var monster in before.Values)
            {
                if (Remap(monster.Id, dx, dy) is not { } id || !after.TryGetValue(id, out var now))
                    continue;

                Assert.InRange(now.X, monster.X - dx * size - 2, monster.X - dx * size + 2);
                Assert.InRange(now.Y, monster.Y - dy * size - 2, monster.Y - dy * size + 2);
                kept++;
            }

            Assert.True(kept > 0, $"No monster kept its identity crossing {dx},{dy}.");
            crossed = true;
            break;
        }

        Assert.True(crossed, "No open border with an unvisited neighbour was found.");
    }

    [Fact]
    public void ItemsOnTheGroundOfTheNextZoneAreSentAndBecomeLocalOnceThere()
    {
        var (room, world) = Open(42);
        var size = OverworldRules.ZoneSize;
        var last = size - 1;
        var here = new ZoneCoord(OverworldRules.StartZone, OverworldRules.StartZone);
        var there = new ZoneCoord(here.X + 1, here.Y);
        var lane = Enumerable.Range(4, last - 8).First(lane => Enumerable.Range(0, 6).All(depth =>
            Walkable(world.ZoneAt(here).Map, new Position(last - depth, lane)) && Walkable(world.ZoneAt(there).Map, new Position(depth, lane))));

        room.Teleport(Connection, here, new Vector(last - 3, lane));
        var items = new Dictionary<int, LiveItemView>();
        FollowItems(items, room, 40);
        Assert.Contains(there, room.OpenZones());

        var dropped = room.DropIn(there, new Position(3, lane), new ItemInstance(ItemCatalog.Get(OverworldCraft.Wood)));
        Assert.NotNull(dropped);
        FollowItems(items, room, 2);

        var seen = Assert.Single(items.Values, item => item.Id == OverworldRoom.NearbyId(1, 0, dropped.Id));
        Assert.Equal(dropped.Tile.X + size, seen.X);
        Assert.Equal(dropped.Tile.Y, seen.Y);

        room.SetInput(Connection, HeroInput.Of(1, 0, false), Now);
        for (var tick = 0; tick < LiveRules.TicksPerSecond * 4 && room.Locate(Connection)?.Zone != there; tick++)
            FollowItems(items, room, 1);
        room.SetInput(Connection, HeroInput.Idle, Now);
        FollowItems(items, room, 1);

        Assert.Equal(there, room.Locate(Connection)?.Zone);
        var local = Assert.Single(items.Values, item => item.Id == dropped.Id);
        Assert.Equal(dropped.Tile.X, local.X);
        Assert.Equal(dropped.Tile.Y, local.Y);
        Assert.DoesNotContain(items.Values, item => item.Id == OverworldRoom.NearbyId(1, 0, dropped.Id));
    }

    [Fact]
    public void FarZonesAreClosedAgain()
    {
        var (room, _) = Open(42);
        var size = OverworldRules.ZoneSize;
        var here = new ZoneCoord(OverworldRules.StartZone, OverworldRules.StartZone);

        room.Teleport(Connection, here, new Vector(size / 2, size / 2));
        Watch(room, 40);
        Assert.True(room.OpenZones().Count >= 5);

        var far = new ZoneCoord(here.X + 3, here.Y);
        room.Teleport(Connection, far, new Vector(size / 2, size / 2));
        Watch(room, 40);

        Assert.All(room.OpenZones(), zone => Assert.True(Math.Abs(zone.X - far.X) <= 1 && Math.Abs(zone.Y - far.Y) <= 1, $"Zone {zone.X},{zone.Y} is still open."));
    }

    private static Dictionary<int, LiveMonsterView> Watch(OverworldRoom room, int ticks)
    {
        var known = new Dictionary<int, LiveMonsterView>();
        for (var tick = 0; tick < ticks; tick++)
            Follow(known, room.Advance(1));
        return known;
    }

    private static void FollowItems(Dictionary<int, LiveItemView> items, OverworldRoom room, int ticks)
    {
        for (var tick = 0; tick < ticks; tick++)
            foreach (var (_, snapshot) in room.Advance(1))
                if ((snapshot.NewFloor?.Items ?? snapshot.Items) is { } list)
                {
                    items.Clear();
                    foreach (var item in list)
                        items[item.Id] = item;
                }
    }

    private static void Follow(Dictionary<int, LiveMonsterView> known, IReadOnlyList<(string ConnectionId, LiveSnapshot Snapshot)> sends)
    {
        foreach (var (_, snapshot) in sends)
        {
            if (snapshot.Full)
                known.Clear();
            foreach (var id in snapshot.Gone ?? [])
                known.Remove(id);
            foreach (var monster in snapshot.Monsters)
                known[monster.Id] = monster;
        }
    }

    private static int? Remap(int id, int stepX, int stepY)
    {
        var (ox, oy, local) = id >= 0 ? (0, 0, id) : Decode(id);
        var (nx, ny) = (ox - stepX, oy - stepY);

        if (Math.Abs(nx) > 1 || Math.Abs(ny) > 1)
            return null;

        return nx == 0 && ny == 0 ? local : OverworldRoom.NearbyId(nx, ny, local);
    }

    private static (int Dx, int Dy, int Id) Decode(int id)
    {
        var value = -id;
        var slot = value / OverworldRoom.NearbyBase - 1;
        return (slot % 3 - 1, slot / 3 - 1, value % OverworldRoom.NearbyBase);
    }

    private static double Outside(double x, double y)
    {
        var last = OverworldRules.ZoneSize - 0.5;
        var gapX = x < -0.5 ? -0.5 - x : x > last ? x - last : 0;
        var gapY = y < -0.5 ? -0.5 - y : y > last ? y - last : 0;
        return Math.Sqrt(gapX * gapX + gapY * gapY);
    }

    private static bool Walkable(DungeonMap map, Position tile) => map.IsInside(tile) && map.GetTile(tile) == TileType.Floor;

    private static (OverworldRoom Room, OverworldSession World) Open(ulong seed)
    {
        var vault = new VaultService(new MemoryVaultRepository(), new MemoryAccountRepository(), new MemorySaveRepository());
        var account = Guid.NewGuid();
        var world = OverworldSession.Start(Guid.NewGuid(), account, Now, seed);
        var hero = HeroSession.Create(Guid.NewGuid(), account, ClassCatalog.Find("knight")!, "Probe", Now);
        var room = new OverworldRoom("PROBE1", Connection, world, false, vault, vault, Now);
        Assert.NotNull(room.Enter(Connection, hero, Now));
        return (room, world);
    }
}
