using System.Security.Cryptography;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Infrastructure.Overworld;

public sealed class OverworldSession
{
    public const string VeilBoss = "dune-scorpion";
    private const int CachedZones = 40;
    private const int MaxWarming = 16;

    private static readonly IReadOnlySet<string> EmptyGoals = new SortedSet<string>();

    private readonly SortedSet<string> _bosses = new(StringComparer.Ordinal);
    private readonly Dictionary<Guid, OverworldBed> _beds = [];
    private readonly Dictionary<int, ZoneState> _zones = [];
    private readonly SortedSet<int> _visited = [];
    private readonly SortedSet<string> _awakened = new(StringComparer.Ordinal);
    private readonly SortedSet<string> _powers = new(StringComparer.Ordinal);
    private readonly Dictionary<Guid, HeroPowerSave> _heroPowers = [];
    private readonly Dictionary<string, long> _guardians = new(StringComparer.Ordinal);
    private readonly Dictionary<Guid, long> _fed = [];
    private readonly Dictionary<(Guid Hero, int Zone), long> _prayers = [];
    private readonly Dictionary<Guid, SortedSet<string>> _goals = [];
    private readonly Dictionary<(Guid Hero, string Item), long> _pantry = [];
    private readonly Dictionary<(Guid Hero, string Quest), QuestSave> _quests = [];
    private readonly Dictionary<ZoneCoord, Zone> _cache = [];
    private readonly Queue<ZoneCoord> _cacheOrder = new();
    private readonly Dictionary<ZoneCoord, Task<Zone>> _warming = [];
    private double _pendingSeconds;

    private OverworldSession(Guid id, Guid accountId, ulong seed, long playSeconds, DateTimeOffset createdAt)
    {
        Id = id;
        AccountId = accountId;
        Seed = seed;
        PlaySeconds = playSeconds;
        CreatedAt = createdAt;
        Plan = new WorldPlan(seed);
    }

    public Guid Id { get; }

    public Guid AccountId { get; }

    public ulong Seed { get; }

    public WorldPlan Plan { get; }

    public long PlaySeconds { get; private set; }

    public DateTimeOffset CreatedAt { get; }

    public IReadOnlyCollection<string> BossesBeaten => _bosses;

    public IReadOnlyCollection<int> Visited => _visited;

    public bool IsVolcanoSealed => !_bosses.Contains(VeilBoss);

    public bool IsNight => OverworldClock.IsNight(PlaySeconds);

    public static OverworldSession Start(Guid id, Guid accountId, DateTimeOffset now, ulong? seed = null) =>
        new(id, accountId, seed ?? BitConverter.ToUInt64(RandomNumberGenerator.GetBytes(sizeof(ulong))), 0, now);

    public static OverworldSession FromSave(Guid id, Guid accountId, OverworldSave save, DateTimeOffset createdAt)
    {
        ArgumentNullException.ThrowIfNull(save);

        var world = new OverworldSession(id, accountId, save.Seed, save.PlaySeconds, createdAt);

        foreach (var boss in save.BossesBeaten ?? [])
            world._bosses.Add(boss);

        foreach (var bed in save.Beds ?? [])
            world._beds[bed.Hero] = bed;

        foreach (var zone in save.Zones ?? [])
            world._zones[zone.Zone] = ZoneState.FromSave(zone);

        foreach (var visited in save.Visited ?? [])
            world._visited.Add(visited);

        foreach (var altar in save.Awakened ?? [])
            world._awakened.Add(altar);

        foreach (var power in save.Powers ?? [])
            world._powers.Add(power);

        foreach (var power in save.HeroPowers ?? [])
            world._heroPowers[power.Hero] = power;

        foreach (var guardian in save.Guardians ?? [])
            world._guardians[guardian.Biome] = guardian.BeatenAt;

        foreach (var fed in save.Fed ?? [])
            world._fed[fed.Hero] = fed.Until;

        foreach (var prayer in save.Prayers ?? [])
            world._prayers[(prayer.Hero, prayer.Zone)] = prayer.ReadyAt;

        foreach (var goals in save.Goals ?? [])
            world._goals[goals.Hero] = new SortedSet<string>(goals.Done, StringComparer.Ordinal);

        foreach (var food in save.Pantry ?? [])
            world._pantry[(food.Hero, food.Item)] = food.SpoilsAt;

        foreach (var quest in save.Quests ?? [])
            world._quests[(quest.Hero, quest.Quest)] = quest;

        return world;
    }

    public static OverworldSession Restore(VaultEntry entry)
    {
        ArgumentNullException.ThrowIfNull(entry);

        if (entry.Kind != VaultKind.Overworld)
            throw new ArgumentException("The entry is not an open world.", nameof(entry));

        return FromSave(entry.Id, entry.AccountId, OverworldSave.FromJson(entry.Data), entry.CreatedAt);
    }

    public OverworldSave ToSave() =>
        new(
            OverworldSave.CurrentVersion,
            Seed,
            PlaySeconds,
            _bosses.Count > 0 ? [.. _bosses] : null,
            _beds.Count > 0 ? [.. _beds.Values] : null,
            _zones.Values.Where(zone => !zone.IsEmpty).Select(zone => zone.ToSave()).ToList() is { Count: > 0 } zones ? zones : null,
            [.. _visited],
            _awakened.Count > 0 ? [.. _awakened] : null,
            _powers.Count > 0 ? [.. _powers] : null,
            _heroPowers.Count > 0 ? [.. _heroPowers.Values] : null,
            _guardians.Count > 0 ? _guardians.Select(pair => new GuardianSave(pair.Key, pair.Value)).ToList() : null,
            _fed.Select(pair => new FedSave(pair.Key, pair.Value)).ToList() is { Count: > 0 } fed ? fed : null,
            _prayers.Where(pair => pair.Value > PlaySeconds).Select(pair => new PrayerSave(pair.Key.Hero, pair.Key.Zone, pair.Value)).ToList() is { Count: > 0 } prayers ? prayers : null,
            _goals.Where(pair => pair.Value.Count > 0).Select(pair => new GoalSave(pair.Key, [.. pair.Value])).ToList() is { Count: > 0 } goals ? goals : null,
            _pantry.Select(pair => new PantrySave(pair.Key.Hero, pair.Key.Item, pair.Value)).ToList() is { Count: > 0 } pantry ? pantry : null,
            _quests.Count > 0 ? [.. _quests.Values] : null);

    public VaultEntry ToEntry(DateTimeOffset now) => new(Id, AccountId, VaultKind.Overworld, ToSave().ToJson(), CreatedAt, now);

    public Zone ZoneAt(ZoneCoord coord)
    {
        if (_cache.TryGetValue(coord, out var cached))
            return cached;

        var zone = _warming.Remove(coord, out var warming) ? warming.GetAwaiter().GetResult() : ZoneGenerator.Generate(Plan, coord, IsVolcanoSealed);
        _cache[coord] = zone;
        _cacheOrder.Enqueue(coord);

        while (_cacheOrder.Count > CachedZones)
            _cache.Remove(_cacheOrder.Dequeue());

        return zone;
    }

    public void Warm(ZoneCoord coord)
    {
        if (!coord.IsInsideWorld || _cache.ContainsKey(coord) || _warming.ContainsKey(coord) || _warming.Count >= MaxWarming)
            return;

        var plan = Plan;
        var sealedVolcano = IsVolcanoSealed;
        _warming[coord] = Task.Run(() => ZoneGenerator.Generate(plan, coord, sealedVolcano));
    }

    public bool IsReady(ZoneCoord coord) =>
        _cache.ContainsKey(coord) || (_warming.TryGetValue(coord, out var warming) && warming.IsCompleted);

    public IEnumerable<ZoneState> Zones => _zones.Values;

    public ZoneState StateOf(ZoneCoord coord)
    {
        if (!_zones.TryGetValue(coord.Index, out var state))
            _zones[coord.Index] = state = new ZoneState(coord.Index);

        return state;
    }

    public bool Visit(ZoneCoord coord) => _visited.Add(coord.Index);

    public bool HasVisited(ZoneCoord coord) => _visited.Contains(coord.Index);

    public OverworldBed SpawnOf(Guid hero)
    {
        if (_beds.TryGetValue(hero, out var bed))
            return bed;

        var start = ZoneAt(ZoneCoord.Start);
        var spot = (start.Find(ZoneSiteKind.Spawn) ?? start.Find(ZoneSiteKind.Campfire))?.At ?? new Position(OverworldRules.ZoneSize / 2, OverworldRules.ZoneSize / 2);
        return new OverworldBed(hero, ZoneCoord.Start.Index, spot.X, spot.Y);
    }

    public bool HasBed(Guid hero) => _beds.ContainsKey(hero);

    public void ForgetBed(Guid hero) => _beds.Remove(hero);

    public void SetBed(Guid hero, ZoneCoord zone, Position at) => _beds[hero] = new OverworldBed(hero, zone.Index, at.X, at.Y);

    public bool Beat(string bossId)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(bossId);

        if (!_bosses.Add(bossId))
            return false;

        if (bossId == VeilBoss)
        {
            _cache.Clear();
            _cacheOrder.Clear();
            _warming.Clear();
        }

        return true;
    }

    public bool Play(double seconds)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(seconds);

        var wasNight = IsNight;
        _pendingSeconds += seconds;

        if (_pendingSeconds >= 1)
        {
            var whole = (long)_pendingSeconds;
            PlaySeconds += whole;
            _pendingSeconds -= whole;
        }

        return wasNight != IsNight;
    }

    public bool IsAwakened(OverworldBiome biome) => _awakened.Contains(biome.ToString());

    public void Awaken(OverworldBiome biome) => _awakened.Add(biome.ToString());

    public bool IsUnlocked(HeroBoon power) => _powers.Contains(power.ToString());

    public IReadOnlyList<HeroBoon> UnlockedPowers => _powers.Select(Enum.Parse<HeroBoon>).ToList();

    public void Unlock(HeroBoon power) => _powers.Add(power.ToString());

    public HeroPowerSave PowerOf(Guid hero) => _heroPowers.GetValueOrDefault(hero) ?? new HeroPowerSave(hero, null, 0, 0);

    public HeroBoon ChosenPower(Guid hero) => PowerOf(hero).Chosen is { } chosen && Enum.TryParse<HeroBoon>(chosen, out var power) ? power : HeroBoon.None;

    public void Choose(Guid hero, HeroBoon power) => _heroPowers[hero] = PowerOf(hero) with { Chosen = power.ToString(), ActiveUntil = 0 };

    public bool IsPowerActive(Guid hero) => PowerOf(hero).ActiveUntil > PlaySeconds;

    public HeroBoon ActiveBoons(Guid hero) => IsPowerActive(hero) ? ChosenPower(hero) : HeroBoon.None;

    public bool UsePower(Guid hero, int seconds, int cooldown)
    {
        var power = PowerOf(hero);

        if (power.Chosen is null || power.ReadyAt > PlaySeconds)
            return false;

        _heroPowers[hero] = power with { ActiveUntil = PlaySeconds + seconds, ReadyAt = PlaySeconds + cooldown };
        return true;
    }

    public void Feed(Guid hero, int seconds) => _fed[hero] = PlaySeconds + seconds;

    public void Snack(Guid hero, int relief)
    {
        var since = Math.Max(OverworldCraft.FedSeconds, SinceMeal(hero) - relief);
        _fed[hero] = PlaySeconds - since + OverworldCraft.FedSeconds;
    }

    public long PrayerReadyIn(Guid hero, ZoneCoord zone) =>
        _prayers.TryGetValue((hero, zone.Index), out var ready) ? Math.Max(0, ready - PlaySeconds) : 0;

    public void Pray(Guid hero, ZoneCoord zone) => _prayers[(hero, zone.Index)] = PlaySeconds + OverworldPlaces.PrayerSeconds;

    public long SinceMeal(Guid hero)
    {
        if (!_fed.TryGetValue(hero, out var until))
        {
            until = PlaySeconds;
            _fed[hero] = until;
        }

        return Math.Max(0, PlaySeconds - (until - OverworldCraft.FedSeconds));
    }

    public bool IsHungry(Guid hero) => SinceMeal(hero) >= OverworldCraft.HungryAfter;

    public bool IsStarving(Guid hero) => SinceMeal(hero) >= OverworldCraft.StarvingAfter;

    public IReadOnlySet<string> GoalsOf(Guid hero) => _goals.TryGetValue(hero, out var done) ? done : EmptyGoals;

    public bool ReachGoal(Guid hero, string goal)
    {
        if (!_goals.TryGetValue(hero, out var done))
            _goals[hero] = done = new SortedSet<string>(StringComparer.Ordinal);

        return done.Add(goal);
    }

    public QuestSave? QuestOf(Guid hero, string quest) => _quests.TryGetValue((hero, quest), out var found) ? found : null;

    public IReadOnlyList<QuestSave> QuestsOf(Guid hero) => _quests.Values.Where(quest => quest.Hero == hero).ToList();

    public bool AcceptQuest(Guid hero, string quest)
    {
        if (_quests.ContainsKey((hero, quest)))
            return false;

        _quests[(hero, quest)] = new QuestSave(hero, quest, 0, false);
        return true;
    }

    public bool AdvanceQuest(Guid hero, string quest, int needed)
    {
        if (!_quests.TryGetValue((hero, quest), out var found) || found.Done || found.Count >= needed)
            return false;

        _quests[(hero, quest)] = found with { Count = found.Count + 1 };
        return true;
    }

    public bool FinishQuest(Guid hero, string quest)
    {
        if (!_quests.TryGetValue((hero, quest), out var found) || found.Done)
            return false;

        _quests[(hero, quest)] = found with { Done = true };
        return true;
    }

    public long? SpoilsAt(Guid hero, string item) => _pantry.TryGetValue((hero, item), out var at) ? at : null;

    public long Stock(Guid hero, string item, int lifeSeconds)
    {
        if (!_pantry.TryGetValue((hero, item), out var at))
            _pantry[(hero, item)] = at = PlaySeconds + lifeSeconds;

        return at;
    }

    public void Empty(Guid hero, string item) => _pantry.Remove((hero, item));

    public IReadOnlyList<(Guid Hero, string Item)> Spoiled() =>
        _pantry.Where(pair => pair.Value <= PlaySeconds).Select(pair => pair.Key).ToList();

    public bool IsFed(Guid hero) => _fed.TryGetValue(hero, out var until) && until > PlaySeconds;

    public long FedFor(Guid hero) => _fed.TryGetValue(hero, out var until) ? Math.Max(0, until - PlaySeconds) : 0;

    public bool IsGuardianReady(OverworldBiome biome) =>
        !_guardians.TryGetValue(biome.ToString(), out var beatenAt) || PlaySeconds - beatenAt >= OverworldClock.CycleSeconds;

    public void GuardianBeaten(OverworldBiome biome) => _guardians[biome.ToString()] = PlaySeconds;

    public bool CanEnterDungeon(OverworldBiome biome) =>
        OverworldProgress.RequiredBossFor(biome) is not { } boss || _bosses.Contains(boss);

    public void SkipToDawn() => PlaySeconds += OverworldClock.CycleSeconds - OverworldClock.TimeOfDay(PlaySeconds);

    public static ZoneCoord CoordOf(int index) => new(index % OverworldRules.ZonesPerSide, index / OverworldRules.ZonesPerSide);
}
