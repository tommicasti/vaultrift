using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Overworld;
using Vaultrift.Infrastructure.Realtime;

namespace Vaultrift.Api.Realtime;

public sealed partial class OverworldRoom
{
    public LiveOverworldResponse Summon(string connectionId) => Progress(connectionId, member =>
    {
        if (SiteNear(member, ZoneSiteKind.Altar) is not { } altar)
            return (false, "Stand next to an altar.");

        var info = OverworldCatalog.Of(altar.Biome);

        if (OverworldProgress.StepOf(altar.Biome) is not { } step)
            return (false, "This altar is silent.");

        var area = member.Area;

        if (area.SummonedBoss is not null)
            return (false, "The altar's guardian is already here.");

        var player = member.Session.Player;
        var awakened = _world.IsAwakened(altar.Biome);

        if (!awakened && Count(player, step.Relic.Id) == 0)
            return (false, $"The altar sleeps. It needs the {step.Relic.Name} from the {OverworldProgress.DungeonName(altar.Biome)}.");

        if (Count(player, step.Offering.Id) < info.Offerings)
            return (false, $"The altar asks for {info.Offerings} {step.Offering.Name}: you have {Count(player, step.Offering.Id)}.");

        Consume(player, step.Offering.Id, info.Offerings);

        if (!awakened)
        {
            Consume(player, step.Relic.Id, 1);
            _world.Awaken(altar.Biome);
        }

        var kind = BestiaryCatalog.Get(info.AltarBossId);
        var at = FreeNear(area.Floor.Map, altar.At, 3) ?? altar.At;
        area.Floor.AddMonster(new Enemy(SummonedBossId, at, kind, Rarity.Epic, area.Zone.Level + SummonedLevelBonus));
        area.SummonedBoss = info.AltarBossId;
        SaveWorld();
        return (true, $"The {kind.Name} answers the altar!");
    });

    public LiveOverworldResponse ChoosePower(string connectionId, HeroBoon power) => Progress(connectionId, member =>
    {
        if (SiteNear(member, ZoneSiteKind.PowerStone) is null)
            return (false, "Stand next to a power stone.");

        if (OverworldProgress.StepOfPower(power) is not { } step)
            return (false, "The stone does not know that power.");

        var player = member.Session.Player;

        if (!_world.IsUnlocked(power))
        {
            if (Count(player, step.Trophy.Id) == 0)
                return (false, $"Bring the {step.Trophy.Name} to wake {step.PowerName}.");

            Consume(player, step.Trophy.Id, 1);
            _world.Unlock(power);
        }

        _world.Choose(member.Session.Id, power);
        SaveWorld();
        return (true, $"{step.PowerName} is yours. Press Z to call on it.");
    });

    public LiveOverworldResponse UsePower(string connectionId) => Progress(connectionId, member =>
    {
        var power = _world.ChosenPower(member.Session.Id);

        if (OverworldProgress.StepOfPower(power) is not { } step)
            return (false, "Choose a power at a power stone first.");

        if (_world.IsPowerActive(member.Session.Id))
            return (false, $"{step.PowerName} is already with you.");

        var ready = _world.PowerOf(member.Session.Id).ReadyAt - _world.PlaySeconds;

        if (!_world.UsePower(member.Session.Id, OverworldProgress.PowerSeconds, OverworldProgress.PowerCooldownSeconds))
            return (false, $"{step.PowerName} returns in {Minutes(ready)}.");

        ApplyBoons();
        return (true, $"{step.PowerName}: {step.PowerDescription.ToLowerInvariant()} for {OverworldProgress.PowerSeconds / 60} minutes.");
    });

    public LiveOverworldResponse EnterDungeon(string connectionId) => Progress(connectionId, member =>
    {
        var entrance = SiteNear(member, ZoneSiteKind.Dungeon) ?? SiteNear(member, ZoneSiteKind.Rift);

        if (entrance is null || DungeonBiomeAt(member.Area.Key.Zone) is not { } biome)
            return (false, "Stand next to a dungeon entrance.");

        if (!_world.CanEnterDungeon(biome))
            return (false, $"The way is shut. Beat the {BossName(OverworldProgress.RequiredBossFor(biome)!)} first.");

        Transfer(member, member.Area.Key with { Floor = 1 });
        return (true, $"You enter the {OverworldProgress.DungeonName(biome)}.");
    });

    public LiveOverworldResponse Pray(string connectionId) => Progress(connectionId, member =>
    {
        if (!member.Area.IsSurface || !member.IsNear(ZoneSiteKind.Shrine))
            return (false, "Stand next to a shrine.");

        var wait = _world.PrayerReadyIn(member.Session.Id, member.Area.Key.Zone);

        if (wait > 0)
            return (false, $"The shrine is quiet. Come back in {(wait + 59) / 60} minutes.");

        _world.Pray(member.Session.Id, member.Area.Key.Zone);
        member.Hero.Player.Rest();
        return (true, "You pray at the shrine. Your wounds close and your mind clears.");
    });

    private LiveOverworldResponse Progress(string connectionId, Func<Member, (bool Ok, string Message)> action)
    {
        lock (_gate)
        {
            if (!_members.TryGetValue(connectionId, out var member))
                return new LiveOverworldResponse(false, "You are not in a world.", null);

            var (ok, message) = action(member);
            Proximity();
            member.Hero.Touch();
            member.SentHeroVersion = member.Hero.Version;
            _partyVersion++;
            return new LiveOverworldResponse(ok, message, member.Arrived ? null : HeroState(member));
        }
    }

    private void BossBeaten(Area area, string bossId, List<LiveEvent> events, Func<AreaKey, List<LiveEvent>> eventsOf)
    {
        var first = _world.Beat(bossId);

        if (OverworldProgress.StepOfBoss(bossId) is { } step)
            foreach (var member in _members.Values.Where(member => member.Area == area))
                Give(member, step.Trophy, RewardKind.Trophy, events);

        if (!first || bossId != OverworldSession.VeilBoss)
            return;

        foreach (var open in _areas.Values.Where(open => open.IsSurface))
            if (open.Floor.ReplaceTiles(TileType.Veil, TileType.Floor) is { } lifted)
                eventsOf(open.Key).Add(lifted);
    }

    private void GuardianBeaten(Area area, OverworldBiome dungeon, List<LiveEvent> events)
    {
        _world.GuardianBeaten(dungeon);

        if (OverworldProgress.StepOf(dungeon) is not { } step)
            return;

        foreach (var member in _members.Values.Where(member => member.Area == area))
            if (!_world.IsAwakened(dungeon) && Count(member.Session.Player, step.Relic.Id) == 0)
                Give(member, step.Relic, RewardKind.Relic, events);
    }

    private void Conquer(Area area, List<LiveEvent> events)
    {
        foreach (var member in _members.Values.Where(member => member.Area == area))
        {
            foreach (var grant in DragonReward.Grant(member.Hero.Player, member.Session.AccountId, member.Session.ClassId, Difficulty.Hardcore, _store, _random))
                events.Add(new LiveRewardGranted(member.Hero.Id, grant.Item.Name, grant.Stashed, grant.Kind, grant.Item.Id));

            member.Hero.Touch();
            _store.Save(member.Session);
        }
    }

    private void Give(Member member, ItemDefinition item, RewardKind kind, List<LiveEvent> events)
    {
        var instance = new ItemInstance(item);
        var stashed = !member.Session.Player.Receive(instance, 1);

        if (stashed)
            _store.Keep(member.Session.AccountId, instance);

        events.Add(new LiveRewardGranted(member.Hero.Id, item.Name, stashed, kind, item.Id));
        member.Hero.Touch();
        _store.Save(member.Session);
    }

    private void ApplyBoons()
    {
        foreach (var member in _members.Values)
        {
            var boons = _world.ActiveBoons(member.Session.Id)
                | (_world.IsFed(member.Session.Id) ? HeroBoon.WellFed : HeroBoon.None)
                | (IsChilled(member) ? HeroBoon.Chilled : HeroBoon.None)
                | (_world.IsStarving(member.Session.Id) ? HeroBoon.Starving : _world.IsHungry(member.Session.Id) ? HeroBoon.Hungry : HeroBoon.None);

            if (member.Hero.Boons != boons)
                member.Area.Floor.SetBoons(member.Hero.Id, boons);

            var second = (int)(_world.PlaySeconds / 15);

            if (second == member.PowerSecond)
                continue;

            member.PowerSecond = second;
            member.Hero.Touch();
        }
    }

    private static int Count(Player player, string itemId) =>
        player.Inventory.Entries.Where(entry => entry.Item.Id == itemId).Sum(entry => entry.Quantity);

    private static void Consume(Player player, string itemId, int amount)
    {
        for (var taken = 0; taken < amount; taken++)
        {
            if (player.Inventory.Entries.FirstOrDefault(entry => entry.Item.Id == itemId) is not { } entry)
                return;

            player.Inventory.RemoveOne(entry.Id);
        }
    }

    private static Position? FreeNear(DungeonMap map, Position center, int distance)
    {
        for (var radius = distance; radius <= distance + 3; radius++)
        {
            foreach (var (dx, dy) in new[] { (0, radius), (radius, 0), (-radius, 0), (0, -radius), (radius, radius), (-radius, radius) })
            {
                var tile = new Position(center.X + dx, center.Y + dy);

                if (map.IsInside(tile) && map.IsWalkable(tile) && !map.IsWater(tile))
                    return tile;
            }
        }

        return null;
    }

    private static string BossName(string bossId) => BestiaryCatalog.Get(bossId).Name;

    private static string Minutes(long seconds) =>
        seconds >= 60 ? $"{(seconds + 59) / 60} minutes" : $"{Math.Max(1, seconds)} seconds";
}
