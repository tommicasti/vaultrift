using Vaultrift.Api.Realtime;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Accounts;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Overworld;
using Vaultrift.Infrastructure.Persistence;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Api.Tests.Realtime;

public sealed class ZoneCrossingTests
{
    private const string Connection = "probe";
    private const int Reach = 3;
    private const int Patience = LiveRules.TicksPerSecond * 4;
    private const double MaxJump = 0.35;
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 12, 0, 0, TimeSpan.Zero);
    private static readonly (int Dx, int Dy)[] Sides = [(1, 0), (-1, 0), (0, 1), (0, -1)];

    [Theory]
    [InlineData(42UL, 0.0, false)]
    [InlineData(2026UL, 0.0, false)]
    [InlineData(42UL, 0.6, false)]
    [InlineData(7UL, 0.45, true)]
    public void AHeroWalkingIntoAnOpenBorderAlwaysReachesTheNextZone(ulong seed, double slant, bool sprint)
    {
        var (room, world) = Open(seed);
        var failures = new List<string>();
        var crossings = 0;
        var blocked = 0;
        var jumps = new List<string>();
        var last = OverworldRules.ZoneSize - 1;

        for (var zy = OverworldRules.StartZone - 2; zy <= OverworldRules.StartZone + 2; zy++)
            for (var zx = OverworldRules.StartZone - 2; zx <= OverworldRules.StartZone + 2; zx++)
                foreach (var (dx, dy) in Sides)
                {
                    var here = new ZoneCoord(zx, zy);
                    var there = new ZoneCoord(zx + dx, zy + dy);
                    var map = world.ZoneAt(here).Map;
                    var next = world.ZoneAt(there).Map;

                    for (var lane = 4; lane < last - 3; lane += 5)
                    {
                        Position Inside(int depth) => dx != 0 ? new(dx > 0 ? last - depth : depth, lane) : new(lane, dy > 0 ? last - depth : depth);
                        Position Beyond(int depth) => dx != 0 ? new(dx > 0 ? depth : last - depth, lane) : new(lane, dy > 0 ? depth : last - depth);

                        if (!Enumerable.Range(0, Reach + 2).All(depth => Open(map, Inside(depth))) || !Enumerable.Range(0, 3).All(depth => Open(next, Beyond(depth))))
                            continue;

                        var start = Inside(Reach);
                        room.Teleport(Connection, here, new Vector(start.X, start.Y));
                        room.SetInput(Connection, HeroInput.Of(dx + (dx == 0 ? slant : 0), dy + (dy == 0 ? slant : 0), false, sprint: sprint), Now);
                        crossings++;

                        var crossed = false;
                        var before = World(room.Locate(Connection));
                        for (var tick = 0; tick < Patience && !crossed; tick++)
                        {
                            room.Advance(1);
                            var now = World(room.Locate(Connection));
                            crossed = room.Locate(Connection)?.Zone == there;
                            if (crossed && now.DistanceTo(before) > MaxJump)
                                jumps.Add($"{here.X},{here.Y} → {there.X},{there.Y} lane {lane}: jumped {now.DistanceTo(before):0.00} tiles from {before.X:0.00},{before.Y:0.00} to {now.X:0.00},{now.Y:0.00}");
                            before = now;
                        }

                        var report = room.Inspect(Connection);
                        var around = report[(report.IndexOf("tiles=[", StringComparison.Ordinal) + 7)..];
                        var hemmed = !report.Contains("monsters=[]", StringComparison.Ordinal) || around.Split('|').Skip(1).Take(3).Any(row => row.Skip(1).Take(3).Any(tile => tile is 'o' or '#'));

                        if (!crossed && hemmed)
                            blocked++;
                        else if (!crossed)
                            failures.Add($"{here.X},{here.Y} → {there.X},{there.Y} lane {lane}: stopped at {Describe(room.Locate(Connection))} {report}");
                    }
                }

        Assert.True(crossings > 100, $"Only {crossings} open borders were tried.");
        Assert.True(blocked * 20 < crossings, $"Trees or monsters stood in the way {blocked} times out of {crossings}.");
        Assert.True(jumps.Count == 0, $"The hero jumped at {jumps.Count} crossings:\n{string.Join('\n', jumps.Take(10))}");
        Assert.True(failures.Count == 0, $"{failures.Count} of {crossings} crossings failed:\n{string.Join('\n', failures.Take(25))}");
    }

    private static Vector World((ZoneCoord Zone, Vector Position)? spot) =>
        spot is { } found ? new Vector(found.Zone.X * OverworldRules.ZoneSize + found.Position.X, found.Zone.Y * OverworldRules.ZoneSize + found.Position.Y) : default;

    private static bool Open(DungeonMap map, Position tile) => map.IsInside(tile) && map.GetTile(tile) == TileType.Floor;

    private static string Describe((ZoneCoord Zone, Vector Position)? spot) =>
        spot is { } found ? $"zone {found.Zone.X},{found.Zone.Y} at {found.Position.X:0.00},{found.Position.Y:0.00}" : "nowhere";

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
