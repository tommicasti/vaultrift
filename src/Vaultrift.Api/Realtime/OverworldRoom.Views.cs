using System.Globalization;
using Vaultrift.Api.Contracts;
using Vaultrift.Api.Mapping;
using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Overworld;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Api.Realtime;

public sealed partial class OverworldRoom
{
    private LiveHeroState HeroState(Member member)
    {
        var heroId = member.Session.Id;
        var belt = member.Session.Player.Equipment.GetValueOrDefault(EquipmentSlot.Belt)?.Item.Definition;
        var light = ItemCatalog.LightOf(belt);
        var spirit = belt is GearDefinition gear && gear.Effects.Any(effect => effect.Kind == EffectKind.SpiritSight);
        var night = _world.IsNight && member.Area.IsSurface;
        var bed = _world.HasBed(heroId) ? _world.SpawnOf(heroId) : null;
        var vision = member.Area.IsSurface ? OverworldClock.Vision(night, light) : Math.Max(OverworldClock.NightVision + 3, light);

        var overworld = new LiveOverworldHero(
            _world.PlaySeconds,
            OverworldClock.DaySeconds,
            OverworldClock.CycleSeconds,
            night,
            vision,
            light,
            spirit,
            member.IsNear(ZoneSiteKind.Bed),
            member.IsNear(ZoneSiteKind.Deposit),
            bed is not null,
            bed is not null && bed.Zone == member.Area.Key.Zone.Index,
            VaultService.DepositCapacity,
            member.IsNear(ZoneSiteKind.Deposit) ? member.Deposit : null,
            AltarView(member),
            member.IsNear(ZoneSiteKind.PowerStone) ? StoneView(member) : null,
            EntranceView(member),
            PowerView(member),
            BenchView(member),
            FireView(member),
            ChestView(member),
            BuildView(member),
            (int)_world.FedFor(heroId),
            HungerOf(heroId),
            member.Hero.Boons.HasFlag(HeroBoon.Chilled),
            LockerView(member),
            member.IsNear(ZoneSiteKind.Shrine) ? new LiveShrineView((int)_world.PrayerReadyIn(heroId, member.Area.Key.Zone)) : null,
            Goals(member, bed is not null));

        var level = member.Area.IsSurface ? member.Area.Zone.Level : member.Area.Zone.Level + member.Area.Key.Floor - 1;
        return LiveMapper.HeroState(member.Session, member.Area.Floor, member.Hero, level, MaxLevel, Difficulty.Hard, 0, false, ExitView(member), overworld);
    }

    private LiveAltarView? AltarView(Member member)
    {
        if (SiteNear(member, ZoneSiteKind.Altar) is not { } altar || OverworldProgress.StepOf(altar.Biome) is not { } step)
            return null;

        var info = OverworldCatalog.Of(altar.Biome);
        var player = member.Session.Player;

        return new LiveAltarView(
            OverworldCatalog.BiomeIdOf(altar.Biome),
            BossName(info.AltarBossId),
            _world.IsAwakened(altar.Biome),
            step.Relic.Name,
            Count(player, step.Relic.Id) > 0,
            step.Offering.Name,
            info.Offerings,
            Count(player, step.Offering.Id),
            member.Area.SummonedBoss is not null);
    }

    private List<LivePowerView> StoneView(Member member)
    {
        var chosen = _world.ChosenPower(member.Session.Id);
        var player = member.Session.Player;

        return OverworldProgress.Steps
            .Select(step => new LivePowerView(
                step.Power.ToString(),
                step.PowerName,
                step.PowerDescription,
                step.Trophy.Name,
                _world.IsUnlocked(step.Power),
                Count(player, step.Trophy.Id) > 0,
                chosen == step.Power))
            .ToList();
    }

    private LiveEntranceView? EntranceView(Member member)
    {
        if (!member.IsNear(ZoneSiteKind.Dungeon) && !member.IsNear(ZoneSiteKind.Rift))
            return null;

        if (DungeonBiomeAt(member.Area.Key.Zone) is not { } biome)
            return null;

        var requires = OverworldProgress.RequiredBossFor(biome);
        var open = _world.CanEnterDungeon(biome);
        return new LiveEntranceView(OverworldProgress.DungeonName(biome), open, open || requires is null ? null : BossName(requires));
    }

    private LivePowerState? PowerView(Member member)
    {
        var power = _world.ChosenPower(member.Session.Id);

        if (OverworldProgress.StepOfPower(power) is not { } step)
            return null;

        var state = _world.PowerOf(member.Session.Id);
        return new LivePowerState(
            step.Power.ToString(),
            step.PowerName,
            step.PowerDescription,
            (int)Math.Max(0, state.ActiveUntil - _world.PlaySeconds),
            (int)Math.Max(0, state.ReadyAt - _world.PlaySeconds));
    }

    private WaystoneResponse? ExitView(Member member) =>
        member.Area.IsSurface || member.Area.Floor.Waystone is not { } exit
            ? null
            : new WaystoneResponse(exit.X, exit.Y, member.Area.Floor.IsAtWaystone(member.Hero.Id), [new DestinationResponse(0, "surface", false, false)]);

    private LiveWelcome Welcome(Member member)
    {
        member.SentMonsters = null;
        member.SentHeroVersion = member.Hero.Version;
        member.HeroSentAt = _time;
        member.SentPartyVersion = _partyVersion;
        return LiveMapper.Welcome(_world.Id, HeroState(member), member.Session, member.Area.Floor, member.Hero, Code, member.ConnectionId == HostConnectionId, IsShared, Party(),
            member.ResumeToken, View(member.Area));
    }

    private LiveOverworldView View(Area area)
    {
        var zone = area.Zone;
        var size = OverworldRules.ZoneSize;

        var zones = _world.Visited
            .Select(OverworldSession.CoordOf)
            .Select(coord => new LiveZoneView(
                coord.X,
                coord.Y,
                OverworldCatalog.BiomeIdOf(_world.Plan.BiomeOf(coord)),
                _world.Plan.LevelOf(coord),
                _world.Plan.LandmarksOf(coord).Select(kind => kind.ToString()).ToList()))
            .ToList();

        var dungeon = area.Dungeon is { } biome
            ? new LiveDungeonView(OverworldProgress.DungeonName(biome), area.Floor.Biome ?? "", area.Key.Floor, area.Floors)
            : null;

        return new LiveOverworldView(
            _world.Seed.ToString(CultureInfo.InvariantCulture),
            zone.Coord.X,
            zone.Coord.Y,
            OverworldRules.ZonesPerSide,
            size,
            area.IsSurface ? zone.Level : zone.Level + area.Key.Floor - 1,
            area.IsSurface ? BiomeRows(zone, 0, 0, size, size) : [],
            area.IsSurface ? zone.Sites.Select(SiteView).ToList() : [],
            zones,
            _world.IsVolcanoSealed,
            area.IsSurface ? Neighbours(zone.Coord) : null,
            dungeon,
            area.IsSurface ? ResourceRows(zone, area.Floor.Map.ToRows()) : null,
            area.IsSurface ? PieceViews(area.State) : null,
            OverworldCraft.BuildRadius,
            OverworldCraft.BuildReach,
            area.IsSurface ? FeatureViews(zone, 0, 0, size, size) : null);
    }

    private static List<LiveFeatureView> FeatureViews(Zone zone, int fromX, int fromY, int width, int height) =>
        zone.Features
            .Where(feature => feature.At.X + feature.Radius >= fromX && feature.At.X - feature.Radius < fromX + width
                && feature.At.Y + feature.Radius >= fromY && feature.At.Y - feature.Radius < fromY + height)
            .Select(feature => new LiveFeatureView(
                feature.Kind.ToString(),
                OverworldPlaces.NameOf(feature.Kind, feature.Biome),
                feature.At.X - fromX,
                feature.At.Y - fromY,
                feature.Radius,
                OverworldCatalog.LetterOf(feature.Biome).ToString(),
                feature.Props.Select(prop => new LiveTileView(prop.X - fromX, prop.Y - fromY)).ToList()))
            .ToList();

    private List<LiveNeighbourView> Neighbours(ZoneCoord center)
    {
        var size = OverworldRules.ZoneSize;
        var band = Math.Min(HorizonBand, size);
        var views = new List<LiveNeighbourView>();

        for (var dy = -1; dy <= 1; dy++)
        {
            for (var dx = -1; dx <= 1; dx++)
            {
                var coord = new ZoneCoord(center.X + dx, center.Y + dy);

                if ((dx == 0 && dy == 0) || !coord.IsInsideWorld)
                    continue;

                var zone = _world.ZoneAt(coord);
                var state = _world.StateOf(coord);
                var fromX = dx < 0 ? size - band : 0;
                var fromY = dy < 0 ? size - band : 0;
                var width = dx == 0 ? size : band;
                var height = dy == 0 ? size : band;
                var live = _areas.TryGetValue(new AreaKey(coord, 0), out var open) ? open.Floor.Map.ToRows() : PatchedRows(zone, state);
                var tiles = live.Skip(fromY).Take(height).Select(row => row.Substring(fromX, width)).ToList();

                views.Add(new LiveNeighbourView(
                    dx * size + fromX,
                    dy * size + fromY,
                    tiles,
                    BiomeRows(zone, fromX, fromY, width, height),
                    ResourceRows(zone, tiles, fromX, fromY),
                    state.Pieces
                        .Where(piece => piece.X >= fromX && piece.X < fromX + width && piece.Y >= fromY && piece.Y < fromY + height)
                        .Select(piece => new LivePieceView(piece.Kind, piece.X - fromX, piece.Y - fromY, piece.Rotation))
                        .ToList(),
                    FeatureViews(zone, fromX, fromY, width, height),
                    zone.Sites
                        .Where(site => site.At.X >= fromX && site.At.X < fromX + width && site.At.Y >= fromY && site.At.Y < fromY + height)
                        .Select(site => new LiveSiteView(site.Kind.ToString(), site.At.X - fromX, site.At.Y - fromY))
                        .ToList()));
            }
        }

        return views;
    }

    private static List<string> BiomeRows(Zone zone, int fromX, int fromY, int width, int height)
    {
        var rows = new List<string>(height);

        for (var y = fromY; y < fromY + height; y++)
        {
            var row = new char[width];

            for (var x = 0; x < width; x++)
                row[x] = OverworldCatalog.LetterOf(zone.BiomeAt(new Position(fromX + x, y)));

            rows.Add(new string(row));
        }

        return rows;
    }

    private static LiveSiteView SiteView(ZoneSite site) => new(site.Kind.ToString(), site.At.X, site.At.Y);

    private IReadOnlyList<LivePartyMember> Party() =>
        _members.Values
            .Select(member => new LivePartyMember(
                member.Hero.Id,
                member.Hero.Name,
                member.Hero.ClassId,
                member.ConnectionId == HostConnectionId,
                GameMapper.ToResponse(member.Session).Player.Equipment))
            .OrderBy(member => member.HeroId)
            .ToList();

    private List<LiveGoalView> Goals(Member member, bool hasBed)
    {
        var player = member.Session.Player;
        var pieces = _world.Zones.SelectMany(zone => zone.Pieces.Select(piece => (Zone: zone, piece.Kind))).ToList();
        bool Built(PieceKind kind) => pieces.Any(piece => piece.Kind == kind.ToString());
        var sheltered = _world.Zones.Any(zone =>
            zone.Pieces.Count(piece => piece.Kind == nameof(PieceKind.Wall)) >= 3
            && zone.Pieces.Any(piece => piece.Kind == nameof(PieceKind.Roof))
            && zone.Pieces.Any(piece => piece.Kind == nameof(PieceKind.Door)));
        var started = pieces.Count > 0;

        return
        [
            new("wood", "Gather wood", "Hit trees: 10 wood make a workbench.", started || Count(player, OverworldCraft.Wood) >= 10),
            new("bench", "Build a workbench", "Press C, pick Workbench and place it near you.", Built(PieceKind.Bench)),
            new("pickaxe", "Craft a pickaxe", "At the workbench: wood and flint from rocks. Rocks then give ore.", Count(player, OverworldCraft.Pickaxe) > 0),
            new("shelter", "Raise a shelter", "Three walls, a door and a roof keep the night out.", sheltered),
            new("bed", "Sleep in your own bed", "Build a bed inside, stand by it and press B to sleep: you come back there when you fall.", hasBed),
            new("fire", "Cook a meal", "Hunt an animal, light a fire and roast the meat.", Built(PieceKind.Fire) && (_world.IsFed(member.Session.Id) || Count(player, OverworldCraft.Roast) > 0)),
        ];
    }

    private int HungerOf(Guid heroId) =>
        (int)Math.Clamp(100 - 100 * Math.Max(0, _world.SinceMeal(heroId) - OverworldCraft.FedSeconds) / (OverworldCraft.StarvingAfter - OverworldCraft.FedSeconds), 0, 100);
}
