using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;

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
}
