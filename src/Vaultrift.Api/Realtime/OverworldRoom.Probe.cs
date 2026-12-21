using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Overworld;

namespace Vaultrift.Api.Realtime;

public sealed partial class OverworldRoom
{
    internal (ZoneCoord Zone, Vector Position)? Locate(string connectionId)
    {
        lock (_gate)
            return _members.TryGetValue(connectionId, out var member) ? (member.Area.Key.Zone, member.Hero.Position) : null;
    }

    internal string Inspect(string connectionId)
    {
        lock (_gate)
        {
            if (!_members.TryGetValue(connectionId, out var member))
                return "gone";

            var hero = member.Hero;
            var near = member.Area.Floor.Monsters.Where(monster => !monster.IsDead && monster.Position.DistanceTo(hero.Position) < 2.5)
                .Select(monster => $"{monster.Kind.Id}@{monster.Position.X:0.0},{monster.Position.Y:0.0}");
            var tile = Collision.TileOf(hero.Position);
            var map = member.Area.Floor.Map;
            var rows = Enumerable.Range(-2, 5).Select(dy => new string(Enumerable.Range(-2, 5)
                .Select(dx => new Position(tile.X + dx, tile.Y + dy))
                .Select(at => map.TileAt(at) switch { null => ' ', TileType.Floor => '.', TileType.Obstacle => 'o', TileType.Water => '~', TileType.Wall => '#', _ => '?' }).ToArray()));
            return $"dead={hero.IsDead} hp={hero.Health} monsters=[{string.Join(' ', near)}] tiles=[{string.Join('|', rows)}]";
        }
    }

    internal void Teleport(string connectionId, ZoneCoord zone, Vector at)
    {
        lock (_gate)
        {
            if (!_members.TryGetValue(connectionId, out var member))
                return;

            Transfer(member, new AreaKey(zone, 0), at);
            member.Area.Floor.SetInput(member.Hero.Id, HeroInput.Idle);
        }
    }

    internal IReadOnlyList<(ZoneCoord Zone, int Id, Vector Position)> MonstersAround(ZoneCoord center)
    {
        lock (_gate)
            return _areas.Values
                .Where(area => area.IsSurface && Math.Abs(area.Key.Zone.X - center.X) <= 1 && Math.Abs(area.Key.Zone.Y - center.Y) <= 1)
                .SelectMany(area => area.Floor.Monsters.Where(monster => !monster.IsDead).Select(monster => (area.Key.Zone, monster.Id, monster.Position)))
                .ToList();
    }

    internal IReadOnlyList<ZoneCoord> OpenZones()
    {
        lock (_gate)
            return _areas.Keys.Where(key => key.IsSurface).Select(key => key.Zone).ToList();
    }

    internal LiveItem? DropIn(ZoneCoord zone, Position at, ItemInstance item)
    {
        lock (_gate)
            return _areas.TryGetValue(new AreaKey(zone, 0), out var area) && area.Floor.Drop(at, item) ? area.Floor.Items[^1] : null;
    }

    internal (string Chapter, IReadOnlyList<LiveGoalView> Goals) GoalsOf(string connectionId)
    {
        lock (_gate)
            return _members.TryGetValue(connectionId, out var member) ? Goals(member, _world.HasBed(member.Session.Id)) : ("", []);
    }

    internal Player? PlayerOf(string connectionId)
    {
        lock (_gate)
            return _members.TryGetValue(connectionId, out var member) ? member.Session.Player : null;
    }

    internal LiveOverworldHero? OverworldOf(string connectionId)
    {
        lock (_gate)
            return _members.TryGetValue(connectionId, out var member) ? HeroState(member).Overworld : null;
    }

    internal void PlaceBeside(string connectionId, PieceKind kind, int dx, int dy)
    {
        lock (_gate)
        {
            if (!_members.TryGetValue(connectionId, out var member))
                return;

            var tile = Collision.TileOf(member.Hero.Position);
            member.Area.State.AddPiece(new PieceSave(kind.ToString(), tile.X + dx, tile.Y + dy, 0));
        }
    }

    internal ZoneSite? VisitSite(string connectionId, ZoneSiteKind kind, OverworldBiome? biome = null)
    {
        lock (_gate)
        {
            if (!_members.TryGetValue(connectionId, out var member))
                return null;

            for (var radius = 0; radius <= 12; radius++)
                for (var x = -radius; x <= radius; x++)
                    for (var y = -radius; y <= radius; y++)
                    {
                        if (Math.Max(Math.Abs(x), Math.Abs(y)) != radius)
                            continue;

                        var coord = new ZoneCoord(ZoneCoord.Start.X + x, ZoneCoord.Start.Y + y);

                        if (!coord.IsInsideWorld)
                            continue;

                        var site = _world.ZoneAt(coord).Sites.FirstOrDefault(site => site.Kind == kind && (biome is null || site.Biome == biome));

                        if (site is null)
                            continue;

                        Transfer(member, new AreaKey(coord, 0), new Vector(site.At.X + 0.5, site.At.Y + 1.5));
                        member.Area.Floor.SetInput(member.Hero.Id, HeroInput.Idle);
                        Proximity();
                        return site;
                    }

            return null;
        }
    }

    internal void Slay(string connectionId, string monsterId, int count)
    {
        lock (_gate)
        {
            if (_members.TryGetValue(connectionId, out var member))
                for (var kill = 0; kill < count; kill++)
                    Hunted(member, monsterId);
        }
    }
}
