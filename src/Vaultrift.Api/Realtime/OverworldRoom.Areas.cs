using Vaultrift.Api.Contracts;
using Vaultrift.Api.Mapping;
using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Persistence;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Overworld;
using Vaultrift.Infrastructure.Persistence;

namespace Vaultrift.Api.Realtime;

public sealed partial class OverworldRoom
{
    private Area AreaOf(AreaKey key)
    {
        if (_areas.TryGetValue(key, out var open))
            return open;

        var area = key.IsSurface ? OpenSurface(key) : OpenDungeon(key);
        _areas[key] = area;
        return area;
    }

    private Area OpenSurface(AreaKey key)
    {
        var zone = _world.ZoneAt(key.Zone);
        var state = _world.StateOf(key.Zone);
        state.Refresh(_world.PlaySeconds);
        state.Regrow(_world.PlaySeconds, OverworldCraft.RegrowSeconds);
        state.Restock(_world.PlaySeconds, OverworldPlaces.ChestRefillSeconds);

        var start = (zone.Find(ZoneSiteKind.Spawn) ?? zone.Find(ZoneSiteKind.Campfire))?.At
            ?? new Position(OverworldRules.ZoneSize / 2, OverworldRules.ZoneSize / 2);
        var floor = new LiveFloor(DungeonMap.Parse(PatchedRows(zone, state)), start, _random, OverworldCatalog.BiomeIdOf(zone.Biome),
            new OverworldLoot(OverworldProgress.LootOf(zone.Biome), _random), OverworldCatalog.FloorOf(zone.Level), _tick)
        {
            Falls = FallRule.DigGrave,
            SlowInWater = true
        };
        floor.Map.RoundObstacles = true;
        floor.Map.Beyond = at => TileBeyond(key.Zone, at);
        var area = new Area(key, zone, state, floor, null, 0);
        var camps = OverworldPopulation.SpawnCamps(zone, _world.Seed, state.Generation);

        for (var camp = 0; camp < camps.Count; camp++)
        {
            if (state.IsCleared(camp) || camps[camp].Count == 0)
                continue;

            foreach (var enemy in camps[camp])
            {
                floor.AddMonster(enemy);
                area.CampOf[enemy.Id] = camp;
            }

            area.Alive[camp] = camps[camp].Count;
        }

        for (var index = 0; index < zone.Chests.Count; index++)
        {
            if (state.IsLooted(index))
                continue;

            var chest = zone.Chests[index];
            var mimic = chest.Mimic ? OverworldPopulation.Mimic(zone, index) : null;
            area.ChestOf[floor.AddChest(chest.At, mimic).Id] = index;
        }

        if (zone.Find(ZoneSiteKind.Merchant) is { } merchant)
            floor.PlaceMerchant(OverworldMerchant.Open(merchant.At, zone.Level, _random));

        foreach (var grave in state.Graves)
            floor.AddGrave(grave.Owner, grave.OwnerName, new Position(grave.X, grave.Y), GraveItems.Restore(grave.Items, VaultContent.Instance));

        floor.SetMight(OverworldClock.MightAt(_world.PlaySeconds));
        area.ItemsVersion = floor.ItemsVersion;
        return area;
    }

    private Area OpenDungeon(AreaKey key)
    {
        var zone = _world.ZoneAt(key.Zone);
        var biome = DungeonBiomeAt(key.Zone) ?? throw new InvalidOperationException("There is no dungeon in that zone.");
        var floors = OverworldDungeon.FloorsOf(_world.Seed, biome);
        var last = key.Floor == floors;
        var ready = last && _world.IsGuardianReady(biome);
        var plan = OverworldDungeon.Create(_world.Seed, biome, key.Floor, zone.Level, ready);
        var floor = new LiveFloor(plan.Map, plan.Start, _random, plan.Biome, new OverworldLoot(OverworldProgress.LootOf(biome), _random) { Meat = false },
            OverworldCatalog.FloorOf(zone.Level + key.Floor), _tick)
        {
            Falls = FallRule.DigGrave,
            IsFinal = biome == OverworldBiome.Volcano
        };
        var area = new Area(key, zone, _world.StateOf(key.Zone), floor, biome, floors);

        foreach (var enemy in plan.Enemies.Where(enemy => !enemy.IsDead && !enemy.Kind.IsStationary))
        {
            floor.AddMonster(enemy);

            if (last && enemy.Kind.IsBoss)
                area.GuardianId = enemy.Id;
        }

        foreach (var chest in plan.Chests ?? [])
            floor.AddChest(chest.Position, chest.Mimic);

        if (plan.Stairs is { } stairs)
            floor.PlaceStairs(stairs, leadsDeeper: true);

        if (plan.Waystone is { } exit)
            floor.PlaceWaystone(exit);

        area.ItemsVersion = floor.ItemsVersion;
        return area;
    }

    private OverworldBiome? DungeonBiomeAt(ZoneCoord coord)
    {
        if (_world.Plan.Rift == coord)
            return OverworldBiome.Volcano;

        foreach (var (biome, zone) in _world.Plan.Dungeons)
            if (zone == coord)
                return biome;

        return null;
    }

    private void Cross()
    {
        foreach (var member in _members.Values.ToList())
        {
            if (member.Hero.IsDead || !member.Area.IsSurface)
                continue;

            var position = member.Hero.Position;
            var size = OverworldRules.ZoneSize;
            var last = size - 1;
            Prefetch(member.Area.Key.Zone, position, last);
            var dx = position.X < -EdgeSlack ? -1 : position.X > last + EdgeSlack ? 1 : 0;
            var dy = position.Y < -EdgeSlack ? -1 : position.Y > last + EdgeSlack ? 1 : 0;

            if (dx == 0 && dy == 0)
                continue;

            var target = new ZoneCoord(member.Area.Key.Zone.X + dx, member.Area.Key.Zone.Y + dy);

            if (!target.IsInsideWorld)
                continue;

            var arrival = new Vector(position.X - dx * size, position.Y - dy * size);
            var map = AreaOf(new AreaKey(target, 0)).Floor.Map;

            if (!Collision.HitsWall(map, arrival, LiveRules.HeroRadius, crossesEdges: true))
                Transfer(member, new AreaKey(target, 0), arrival);
            else if (Landing(map, arrival, dx, dy) is { } landing)
                Transfer(member, new AreaKey(target, 0), landing);
        }
    }

    private TileType? TileBeyond(ZoneCoord zone, Position at)
    {
        var size = OverworldRules.ZoneSize;
        var ox = (int)Math.Floor((double)at.X / size);
        var oy = (int)Math.Floor((double)at.Y / size);

        if (Math.Abs(ox) > 1 || Math.Abs(oy) > 1)
            return null;

        var coord = new ZoneCoord(zone.X + ox, zone.Y + oy);

        if (!coord.IsInsideWorld)
            return null;

        var local = new Position(at.X - ox * size, at.Y - oy * size);
        return BorderMap(coord).GetTile(local);
    }

    private DungeonMap BorderMap(ZoneCoord coord)
    {
        if (_areas.TryGetValue(new AreaKey(coord, 0), out var open))
            return open.Floor.Map;

        if (!_beyond.TryGetValue(coord, out var map))
        {
            map = DungeonMap.Parse(PatchedRows(_world.ZoneAt(coord), _world.StateOf(coord)));
            _beyond[coord] = map;
        }

        return map;
    }

    private void Prefetch(ZoneCoord zone, Vector position, int last)
    {
        var px = position.X < PrefetchReach ? -1 : position.X > last - PrefetchReach ? 1 : 0;
        var py = position.Y < PrefetchReach ? -1 : position.Y > last - PrefetchReach ? 1 : 0;

        if (px == 0 && py == 0)
            return;

        for (var dy = -2; dy <= 2; dy++)
            for (var dx = -2; dx <= 2; dx++)
                if ((px != 0 && Math.Sign(dx) == px) || (py != 0 && Math.Sign(dy) == py))
                    _world.Warm(new ZoneCoord(zone.X + dx, zone.Y + dy));
    }

    private static Vector? Landing(DungeonMap map, Vector arrival, int dx, int dy)
    {
        for (var inward = 0; inward <= LandingSearch; inward++)
        {
            for (var shift = 0; shift <= LandingSearch; shift++)
            {
                foreach (var side in shift == 0 ? [0] : new[] { -shift, shift })
                {
                    var candidate = new Vector(
                        arrival.X - dx * inward + (dx == 0 ? side : 0),
                        arrival.Y - dy * inward + (dy == 0 ? side : 0));
                    var tile = Collision.TileOf(candidate);

                    if (map.IsInside(tile) && Tiles.IsWalkable(map.GetTile(tile)))
                        return candidate;
                }
            }
        }

        return null;
    }

    private void Transfer(Member member, AreaKey key, Vector? at = null)
    {
        var input = member.Hero.Input;
        member.Area.Floor.RemoveHero(member.Hero.Id);

        var area = AreaOf(key);

        if (key.IsSurface)
            _world.Visit(key.Zone);

        var hero = area.Floor.AddHero(member.Hero.Id, member.Session.Player, member.Session.Id);
        hero.Look = member.Session.Look?.Code;

        if (at is { } spot)
            area.Floor.Place(hero.Id, spot);

        if (key.IsSurface && member.Area.IsSurface || key.Zone == member.Area.Key.Zone && key.IsSurface == member.Area.IsSurface)
            area.Floor.SetInput(hero.Id, input);

        if (member.AwayUntil is not null)
            area.Floor.SetAway(hero.Id, true);

        area.Floor.SetBoons(hero.Id, member.Hero.Boons);
        member.Hero = hero;
        member.Area = area;
        member.Arrived = true;
        member.Near.Clear();
        member.Deposit = null;
        _partyVersion++;
    }

    private void Surface(Member member)
    {
        var zone = _world.ZoneAt(member.Area.Key.Zone);
        var entrance = zone.Find(ZoneSiteKind.Dungeon) ?? zone.Find(ZoneSiteKind.Rift);
        var at = entrance is { } site ? new Vector(site.At.X, site.At.Y + 2) : (Vector?)null;
        Transfer(member, new AreaKey(member.Area.Key.Zone, 0), at);
    }

    private void Unload()
    {
        foreach (var area in _areas.Values.Where(area => !_watched.Contains(area.Key) && _members.Values.All(member => member.Area != area)).OrderBy(area => area.IsSurface).ToList())
        {
            Retire(area);
            _areas.Remove(area.Key);
        }
    }

    private void Retire(Area area)
    {
        _beyond.Remove(area.Key.Zone);

        if (area.IsSurface)
        {
            area.State.SetGraves(GravesOf(area));
            area.State.Leave(_world.PlaySeconds);
            return;
        }

        var left = GravesOf(area).ToList();

        if (left.Count == 0)
            return;

        var entrance = area.Zone.Find(ZoneSiteKind.Dungeon) ?? area.Zone.Find(ZoneSiteKind.Rift);
        var spot = entrance?.At ?? new Position(OverworldRules.ZoneSize / 2, OverworldRules.ZoneSize / 2);
        var moved = left.Select((grave, index) => grave with { X = spot.X - 1 + index % 3, Y = spot.Y + 2 + index / 3 }).ToList();

        if (_areas.TryGetValue(new AreaKey(area.Key.Zone, 0), out var surface) && surface != area)
        {
            foreach (var grave in moved)
                surface.Floor.AddGrave(grave.Owner, grave.OwnerName, new Position(grave.X, grave.Y), GraveItems.Restore(grave.Items, VaultContent.Instance));

            surface.State.SetGraves(GravesOf(surface));
        }
        else
            area.State.SetGraves([.. area.State.Graves, .. moved]);
    }

    private static IEnumerable<OverworldGrave> GravesOf(Area area) =>
        area.Floor.Graves.Select(grave => new OverworldGrave(grave.Owner, grave.OwnerName, grave.Tile.X, grave.Tile.Y, GraveItems.Capture(grave.Items)));

    private void Remember(Area area, IReadOnlyList<LiveEvent> step, List<LiveEvent> events, Func<AreaKey, List<LiveEvent>> eventsOf)
    {
        var changed = false;

        foreach (var happened in step)
        {
            switch (happened)
            {
                case MonsterSlain slain when area.SummonedBoss is { } boss && slain.MonsterId == SummonedBossId:
                    area.SummonedBoss = null;
                    BossBeaten(area, boss, events, eventsOf);
                    changed = true;
                    break;
                case MonsterSlain slain when area.GuardianId == slain.MonsterId && area.Dungeon is { } dungeon:
                    area.GuardianId = null;
                    GuardianBeaten(area, dungeon, events);
                    changed = true;
                    break;
                case MonsterSlain slain when area.IsSurface && area.CampOf.Remove(slain.MonsterId, out var camp):
                    if (area.Alive.TryGetValue(camp, out var alive) && alive <= 1)
                    {
                        area.Alive.Remove(camp);
                        area.State.Clear(camp);
                        changed = true;
                    }
                    else if (alive > 1)
                        area.Alive[camp] = alive - 1;
                    break;
                case LiveGraveDug or LiveGraveRecovered or LiveGraveLost when area.IsSurface:
                    area.State.SetGraves(GravesOf(area));
                    changed = true;
                    break;
                case LiveVaultConquered when area.Dungeon == OverworldBiome.Volcano:
                    Conquer(area, events);
                    changed = true;
                    break;
                case HeroAtStairs stairs when !area.IsSurface && MemberOf(stairs.HeroId) is { } climber:
                    if (area.IsLastFloor)
                        Surface(climber);
                    else
                        Transfer(climber, area.Key with { Floor = area.Key.Floor + 1 });
                    break;
                case ChestLooted looted when area.IsSurface && area.ChestOf.TryGetValue(looted.ChestId, out var opened):
                    area.State.Loot(opened, _world.PlaySeconds);
                    changed = true;
                    break;
                case MimicSprang sprang when area.IsSurface && area.ChestOf.TryGetValue(sprang.ChestId, out var trapped):
                    area.State.Loot(trapped, _world.PlaySeconds);
                    changed = true;
                    break;
                case ObstacleBroken broken when area.IsSurface:
                    Gather(area, broken, events);
                    break;
                case HeroRespawned respawned when MemberOf(respawned.HeroId) is { } member:
                    WakeUp(member);
                    break;
            }
        }

        if (changed && _time - _worldSavedAt >= Room.SaveSeconds)
            SaveWorld();
    }

    private void WakeUp(Member member)
    {
        var bed = _world.SpawnOf(member.Session.Id);

        if (!BedExists(bed))
        {
            _world.ForgetBed(member.Session.Id);
            bed = _world.SpawnOf(member.Session.Id);
        }

        var key = new AreaKey(OverworldSession.CoordOf(bed.Zone), 0);
        var at = Beside(AreaOf(key).Floor.Map, new Position(bed.X, bed.Y));

        if (key == member.Area.Key)
            member.Area.Floor.Place(member.Hero.Id, at);
        else
            Transfer(member, key, at);
    }

    private static Vector Beside(DungeonMap map, Position bed)
    {
        if (map.IsWalkable(bed))
            return new Vector(bed.X, bed.Y);

        foreach (var (dx, dy) in new[] { (0, 1), (1, 0), (-1, 0), (0, -1), (1, 1), (-1, 1), (1, -1), (-1, -1) })
        {
            var tile = new Position(bed.X + dx, bed.Y + dy);

            if (map.IsWalkable(tile) && !map.IsWater(tile) && !map.IsLava(tile))
                return new Vector(tile.X, tile.Y);
        }

        return new Vector(bed.X, bed.Y);
    }

    private void Proximity()
    {
        foreach (var member in _members.Values)
        {
            var near = SitesOf(member.Area).Where(site => IsNear(member, site)).Select(site => site.Kind).ToHashSet();

            if (near.SetEquals(member.Near))
                continue;

            var depositBefore = member.IsNear(ZoneSiteKind.Deposit);
            member.Near.Clear();
            member.Near.UnionWith(near);

            if (member.IsNear(ZoneSiteKind.Deposit) != depositBefore)
                member.Deposit = member.IsNear(ZoneSiteKind.Deposit) ? ReadDeposit(member) : null;

            member.Hero.Touch();
        }
    }

    private static bool IsNear(Member member, ZoneSite site)
    {
        if (member.Hero.IsDead)
            return false;

        var position = member.Hero.Position;
        var reach = site.Kind is ZoneSiteKind.Altar or ZoneSiteKind.Dungeon or ZoneSiteKind.Rift ? SiteReach + 1 : SiteReach;
        return Math.Abs(site.At.X - position.X) <= reach && Math.Abs(site.At.Y - position.Y) <= reach;
    }

    private ZoneSite? SiteNear(Member member, ZoneSiteKind kind) =>
        SitesOf(member.Area).FirstOrDefault(site => site.Kind == kind && IsNear(member, site));

    private IReadOnlyList<DepositSlotResponse> ReadDeposit(Member member) =>
        _saver.Deposit(member.Session.AccountId)
            .Select((stored, index) => new DepositSlotResponse(index, GameMapper.ToItemResponse(stored.Item), stored.Quantity))
            .ToList();
}
