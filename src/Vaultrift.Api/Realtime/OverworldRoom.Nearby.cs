using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Realtime;

namespace Vaultrift.Api.Realtime;

public sealed partial class OverworldRoom
{
    public const double WatchReach = 44;
    public const double KeepReach = 52;
    public const int NearbyBase = 100_000_000;

    private static readonly (int X, int Y)[] Around = [(-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1)];

    private readonly HashSet<AreaKey> _watched = [];

    public static int NearbyId(int dx, int dy, int id) => -(((dy + 1) * 3 + dx + 2) * NearbyBase + id);

    private void Watch()
    {
        var keep = new HashSet<AreaKey>();
        var opened = false;

        foreach (var member in _members.Values)
        {
            if (!member.Area.IsSurface)
                continue;

            var center = member.Area.Key.Zone;

            foreach (var (dx, dy) in Around)
            {
                var coord = new ZoneCoord(center.X + dx, center.Y + dy);

                if (!coord.IsInsideWorld)
                    continue;

                var key = new AreaKey(coord, 0);
                var gap = GapTo(member.Hero.Position, dx, dy);

                if (_areas.ContainsKey(key))
                {
                    if (gap < KeepReach)
                        keep.Add(key);

                    continue;
                }

                if (gap >= WatchReach)
                    continue;

                if (opened || !_world.IsReady(coord))
                {
                    _world.Warm(coord);
                    continue;
                }

                AreaOf(key);
                keep.Add(key);
                opened = true;
            }
        }

        _watched.Clear();
        _watched.UnionWith(keep);
    }

    private static double GapTo(Vector position, int dx, int dy)
    {
        var last = OverworldRules.ZoneSize - 0.5;
        var gapX = dx < 0 ? position.X + 0.5 : dx > 0 ? last - position.X : 0;
        var gapY = dy < 0 ? position.Y + 0.5 : dy > 0 ? last - position.Y : 0;
        return Math.Sqrt(Math.Max(0, gapX) * Math.Max(0, gapX) + Math.Max(0, gapY) * Math.Max(0, gapY));
    }

    private static double Outside(double x, double y)
    {
        var last = OverworldRules.ZoneSize - 0.5;
        var gapX = x < -0.5 ? -0.5 - x : x > last ? x - last : 0;
        var gapY = y < -0.5 ? -0.5 - y : y > last ? y - last : 0;
        return Math.Sqrt(gapX * gapX + gapY * gapY);
    }

    private LiveSnapshot WithNearby(Area area, LiveSnapshot own, IReadOnlyDictionary<AreaKey, LiveSnapshot> bases)
    {
        if (!area.IsSurface)
            return own;

        var size = OverworldRules.ZoneSize;
        List<LiveMonsterView>? monsters = null;
        List<LiveHeroView>? heroes = null;

        foreach (var (dx, dy) in Around)
        {
            var key = new AreaKey(new ZoneCoord(area.Key.Zone.X + dx, area.Key.Zone.Y + dy), 0);

            if (!bases.TryGetValue(key, out var other))
                continue;

            foreach (var monster in other.Monsters)
            {
                var x = monster.X + dx * size;
                var y = monster.Y + dy * size;

                if (Outside(x, y) < WatchReach)
                    (monsters ??= [.. own.Monsters]).Add(monster with { Id = NearbyId(dx, dy, monster.Id), X = x, Y = y });
            }

            foreach (var hero in other.Heroes)
                (heroes ??= [.. own.Heroes]).Add(hero with { X = hero.X + dx * size, Y = hero.Y + dy * size });
        }

        return monsters is null && heroes is null ? own : own with { Monsters = monsters ?? own.Monsters, Heroes = heroes ?? own.Heroes };
    }

    private bool ItemsChangedAround(Area area, bool ownChanged)
    {
        if (!area.IsSurface)
            return false;

        var signature = string.Join(';', Around.Select(offset => _areas.TryGetValue(NeighbourKey(area, offset), out var other) ? $"{other.Floor.ItemsVersion}" : "-"));

        if (!ownChanged && signature == area.NearbyItems)
            return false;

        area.NearbyItems = signature;
        return true;
    }

    private IReadOnlyList<LiveItemView> ItemsAround(Area area)
    {
        var own = LiveMapper.Items(area.Floor);

        if (!area.IsSurface)
            return own;

        var size = OverworldRules.ZoneSize;
        var items = own.ToList();

        foreach (var offset in Around)
        {
            if (!_areas.TryGetValue(NeighbourKey(area, offset), out var other))
                continue;

            foreach (var item in LiveMapper.Items(other.Floor))
            {
                var x = item.X + offset.X * size;
                var y = item.Y + offset.Y * size;

                if (Outside(x, y) < WatchReach)
                    items.Add(item with { Id = NearbyId(offset.X, offset.Y, item.Id), X = x, Y = y });
            }
        }

        return items;
    }

    private static AreaKey NeighbourKey(Area area, (int X, int Y) offset) =>
        new(new ZoneCoord(area.Key.Zone.X + offset.X, area.Key.Zone.Y + offset.Y), 0);
}

