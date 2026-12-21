using System.Security.Cryptography;
using Vaultrift.Api.Contracts;
using Vaultrift.Api.Mapping;
using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Randomness;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Accounts;
using Vaultrift.Infrastructure.Overworld;
using Vaultrift.Infrastructure.Persistence;
using Vaultrift.Infrastructure.Realtime;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Api.Realtime;

public sealed partial class OverworldRoom : ILiveRoom
{
    public const double EdgeSlack = 0.5;
    public const double PrefetchReach = 24;
    public const double SiteReach = LiveRules.FixtureReach + 0.4;
    public const int MaxLevel = 45;
    public const int LandingSearch = 4;
    public const int HorizonBand = OverworldRules.ZoneSize;
    public const int SummonedBossId = 999;
    public const int SummonedLevelBonus = 3;

    private readonly Lock _gate = new();
    private readonly OverworldSession _world;
    private readonly IVaultSaver _store;
    private readonly IOverworldSaver _saver;
    private readonly IRandom _random;
    private readonly Func<Guid, LiveFeats, IReadOnlyList<TrophyDefinition>>? _trophies;
    private readonly Dictionary<string, Member> _members = [];
    private readonly Dictionary<AreaKey, Area> _areas = [];
    private readonly Dictionary<ZoneCoord, DungeonMap> _beyond = [];
    private int _nextHeroId = LiveArena.FirstHeroId;
    private int _partyVersion;
    private long _tick;
    private double _time;
    private double _worldSavedAt;

    private readonly record struct AreaKey(ZoneCoord Zone, int Floor)
    {
        public bool IsSurface => Floor == 0;
    }

    private sealed class Area(AreaKey key, Zone zone, ZoneState state, LiveFloor floor, OverworldBiome? dungeon, int floors)
    {
        public AreaKey Key { get; } = key;

        public Zone Zone { get; } = zone;

        public ZoneState State { get; } = state;

        public LiveFloor Floor { get; } = floor;

        public OverworldBiome? Dungeon { get; } = dungeon;

        public int Floors { get; } = floors;

        public Dictionary<int, int> CampOf { get; } = [];

        public Dictionary<int, int> Alive { get; } = [];

        public Dictionary<int, int> ChestOf { get; } = [];

        public int ItemsVersion { get; set; } = -1;

        public string? NearbyItems { get; set; }

        public int PiecesVersion { get; set; }

        public int? GuardianId { get; set; }

        public string? SummonedBoss { get; set; }

        public bool IsSurface => Key.IsSurface;

        public bool IsLastFloor => Key.Floor == Floors;
    }

    private sealed class Member(string connectionId, HeroSession session, LiveHero hero, Area area)
    {
        public string ConnectionId { get; set; } = connectionId;

        public string ResumeToken { get; } = Convert.ToHexString(RandomNumberGenerator.GetBytes(16));

        public DateTimeOffset? AwayUntil { get; set; }

        public HeroSession Session { get; } = session;

        public LiveHero Hero { get; set; } = hero;

        public Area Area { get; set; } = area;

        public bool Arrived { get; set; }

        public int SentHeroVersion { get; set; } = -1;

        public WeatherKind Weather { get; set; }

        public double HeroSentAt { get; set; } = double.NegativeInfinity;

        public int SentPartyVersion { get; set; } = -1;

        public Dictionary<int, LiveMonsterView>? SentMonsters { get; set; }

        public double MonstersSentAt { get; set; }

        public int SavedHeroVersion { get; set; }

        public double SavedAt { get; set; }

        public HashSet<ZoneSiteKind> Near { get; } = [];

        public IReadOnlyList<DepositSlotResponse>? Deposit { get; set; }

        public long PendingCoins { get; set; }

        public int PowerSecond { get; set; } = -1;

        public List<TrophyResponse> Trophies { get; } = [];

        public bool IsNear(ZoneSiteKind kind) => Near.Contains(kind);
    }

    public OverworldRoom(
        string code,
        string hostConnectionId,
        OverworldSession world,
        bool isShared,
        IVaultSaver store,
        IOverworldSaver saver,
        DateTimeOffset now,
        Func<Guid, LiveFeats, IReadOnlyList<TrophyDefinition>>? trophies = null)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(code);
        ArgumentException.ThrowIfNullOrWhiteSpace(hostConnectionId);
        ArgumentNullException.ThrowIfNull(world);
        ArgumentNullException.ThrowIfNull(store);
        ArgumentNullException.ThrowIfNull(saver);

        Code = code;
        HostConnectionId = hostConnectionId;
        IsShared = isShared;
        _world = world;
        _store = store;
        _saver = saver;
        _trophies = trophies;
        _random = new SeededRandom(world.Seed ^ (ulong)now.ToUnixTimeMilliseconds());
        LastInputAt = now;
    }

    public string Code { get; }

    public string HostConnectionId { get; private set; }

    public bool IsShared { get; }

    public Guid WorldId => _world.Id;

    public string? EndedMessage => null;

    public DateTimeOffset LastInputAt { get; private set; }

    public IReadOnlyList<string> Connections
    {
        get
        {
            lock (_gate)
                return _members.Keys.ToList();
        }
    }

    public bool IsFull
    {
        get
        {
            lock (_gate)
                return _members.Count >= LiveRules.MaxHeroes;
        }
    }

    public IReadOnlyCollection<ZoneCoord> ActiveZones
    {
        get
        {
            lock (_gate)
                return _areas.Keys.Where(key => key.IsSurface).Select(key => key.Zone).ToList();
        }
    }

    public LiveWelcome? Enter(string connectionId, HeroSession session, DateTimeOffset now)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(connectionId);
        ArgumentNullException.ThrowIfNull(session);

        lock (_gate)
        {
            if (!_members.ContainsKey(connectionId))
            {
                if (_members.Count >= LiveRules.MaxHeroes)
                    return null;

                var bed = _world.SpawnOf(session.Id);
                var area = AreaOf(new AreaKey(OverworldSession.CoordOf(bed.Zone), 0));
                _world.Visit(area.Key.Zone);
                var id = _nextHeroId++;
                var hero = area.Floor.AddHero(id, session.Player, session.Id);
                hero.Look = session.Look?.Code;
                area.Floor.Place(id, Beside(area.Floor.Map, new Position(bed.X, bed.Y)));
                _members[connectionId] = new Member(connectionId, session, hero, area) { SavedHeroVersion = hero.Version, SavedAt = _time };
                _partyVersion++;
            }

            LastInputAt = now;
            return Welcome(_members[connectionId]);
        }
    }

    public bool Park(string connectionId, DateTimeOffset now)
    {
        lock (_gate)
        {
            if (!_members.TryGetValue(connectionId, out var member))
                return false;

            member.AwayUntil = now + Room.ResumeGrace;
            member.Area.Floor.SetAway(member.Hero.Id, true);
            FlushCoins(member);
            _store.Save(member.Session);
            _partyVersion++;
            return true;
        }
    }

    public bool HasToken(string token)
    {
        lock (_gate)
            return _members.Values.Any(member => member.ResumeToken == token);
    }

    public (string Previous, LiveWelcome Welcome)? Resume(string token, Guid accountId, string connectionId, DateTimeOffset now)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(connectionId);

        lock (_gate)
        {
            if (_members.Values.FirstOrDefault(member => member.ResumeToken == token && member.Session.AccountId == accountId) is not { } member)
                return null;

            var previous = member.ConnectionId;
            _members.Remove(previous);
            member.ConnectionId = connectionId;
            _members[connectionId] = member;

            if (HostConnectionId == previous)
                HostConnectionId = connectionId;

            member.AwayUntil = null;
            member.Area.Floor.SetAway(member.Hero.Id, false);
            LastInputAt = now;
            _partyVersion++;
            return (previous, Welcome(member));
        }
    }

    public IReadOnlyList<string> ExpiredAway(DateTimeOffset now)
    {
        lock (_gate)
            return _members.Values.Where(member => member.AwayUntil <= now).Select(member => member.ConnectionId).ToList();
    }

    public void Leave(string connectionId)
    {
        lock (_gate)
        {
            if (!_members.Remove(connectionId, out var member))
                return;

            member.Area.Floor.RemoveHero(member.Hero.Id);
            FlushCoins(member);
            _store.Save(member.Session);
            _partyVersion++;
            Watch();
            Unload();
        }
    }

    public void Close()
    {
        lock (_gate)
        {
            foreach (var member in _members.Values)
            {
                member.Area.Floor.RemoveHero(member.Hero.Id);
                FlushCoins(member);
                _store.Save(member.Session);
            }

            _members.Clear();

            foreach (var area in _areas.Values.OrderBy(area => area.IsSurface).ToList())
                Retire(area);

            _areas.Clear();
            _saver.Save(_world);
            _partyVersion++;
        }
    }

    public Guid? HeroOf(string connectionId)
    {
        lock (_gate)
            return _members.TryGetValue(connectionId, out var member) ? member.Session.Id : null;
    }

    public void SetInput(string connectionId, HeroInput input, DateTimeOffset now)
    {
        lock (_gate)
        {
            if (!_members.TryGetValue(connectionId, out var member))
                return;

            member.Area.Floor.SetInput(member.Hero.Id, input);
            LastInputAt = now;
        }
    }

    public IReadOnlyList<(string ConnectionId, LiveSnapshot Snapshot)> Advance(int ticks)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(ticks, 1);

        lock (_gate)
        {
            var events = new Dictionary<AreaKey, List<LiveEvent>>();
            List<LiveEvent> EventsOf(AreaKey key) => events.TryGetValue(key, out var list) ? list : events[key] = [];

            for (var tick = 0; tick < ticks; tick++)
            {
                _tick++;
                _time += LiveRules.TickSeconds;

                foreach (var area in _areas.Values.ToList())
                {
                    var step = area.Floor.Step();
                    var list = EventsOf(area.Key);
                    list.AddRange(step);
                    Notice(area, step);
                    Remember(area, step, list, EventsOf);
                }

                Cross();

                if (_world.Play(LiveRules.TickSeconds))
                    Nightfall();
            }

            Watch();
            Unload();
            Proximity();
            Spoil();
            Garden();
            Skies();
            ApplyBoons();
            SaveChanged();

            var bases = new Dictionary<AreaKey, LiveSnapshot>();
            var shared = new Dictionary<AreaKey, LiveSnapshot>();
            LiveSnapshot SharedOf(Area area) => shared.TryGetValue(area.Key, out var known) ? known : shared[area.Key] = WithNearby(area, bases[area.Key], bases);
            IReadOnlyList<LivePartyMember>? party = null;
            var sends = new List<(string, LiveSnapshot)>();

            foreach (var area in _areas.Values)
            {
                IReadOnlyList<LiveItemView>? items = null;

                if (area.Floor.ItemsVersion != area.ItemsVersion)
                {
                    area.ItemsVersion = area.Floor.ItemsVersion;
                    items = LiveMapper.Items(area.Floor);
                }

                IReadOnlyList<LivePieceView>? pieces = null;

                if (area.IsSurface && area.State.PiecesVersion != area.PiecesVersion)
                {
                    area.PiecesVersion = area.State.PiecesVersion;
                    pieces = PieceViews(area.State);
                }

                bases[area.Key] = LiveMapper.Snapshot(area.Floor, events.GetValueOrDefault(area.Key) ?? [], items: items) with { Pieces = pieces };
            }

            foreach (var area in _areas.Values)
                if (ItemsChangedAround(area, bases[area.Key].Items is not null))
                    bases[area.Key] = bases[area.Key] with { Items = ItemsAround(area) };

            foreach (var member in _members.Values)
            {
                if (member.AwayUntil is not null)
                    continue;

                if (member.Arrived)
                {
                    member.Arrived = false;
                    var welcome = Welcome(member);
                    sends.Add((member.ConnectionId, MonstersFor(member, WithNearby(member.Area, LiveMapper.Snapshot(member.Area.Floor, []), bases)) with
                    {
                        Hero = welcome.Hero,
                        Party = welcome.Party,
                        NewFloor = welcome,
                        Trophies = TakeTrophies(member)
                    }));
                    continue;
                }

                LiveHeroState? hero = null;

                if (member.Hero.Version != member.SentHeroVersion && _time - member.HeroSentAt >= Room.HeroStateSeconds)
                {
                    member.SentHeroVersion = member.Hero.Version;
                    member.HeroSentAt = _time;
                    hero = HeroState(member);
                }

                IReadOnlyList<LivePartyMember>? memberParty = null;

                if (member.SentPartyVersion != _partyVersion)
                {
                    member.SentPartyVersion = _partyVersion;
                    memberParty = party ??= Party();
                }

                sends.Add((member.ConnectionId, MonstersFor(member, SharedOf(member.Area)) with { Hero = hero, Party = memberParty, Trophies = TakeTrophies(member) }));
            }

            return sends;
        }
    }

    public LiveActionResponse? Act(string connectionId, Func<LiveAct, TurnResult> action, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(action);

        lock (_gate)
        {
            if (!_members.TryGetValue(connectionId, out var member))
                return null;

            LastInputAt = now;
            var result = action(new LiveAct(member.Area.Floor, member.Hero, member.Session.Game));

            var bought = result.Events.OfType<ItemBought>().ToList();
            if (bought.Count > 0)
                Grant(member, new LiveFeats(member.Session.ClassId)
                {
                    FoundExotic = bought.Any(item => item.Item.Rarity == Rarity.Exotic),
                    Legendaries = bought.Count(item => item.Item.Rarity == Rarity.Legendary),
                    Purchases = bought.Count
                });

            var response = GameMapper.ToResponse(member.Session, result);
            member.Hero.Touch();
            member.SentHeroVersion = member.Hero.Version;
            _partyVersion++;
            return new LiveActionResponse(response.Events, HeroState(member));
        }
    }

    public StatsPreviewResponse? Preview(string connectionId, int entryId, EquipmentSlot? hand)
    {
        lock (_gate)
        {
            if (!_members.TryGetValue(connectionId, out var member))
                return null;

            return Room.ToResponse(member.Hero.Player.PreviewEquip(entryId, hand, VaultContent.Instance));
        }
    }

    public StatsPreviewResponse? PreviewOffer(string connectionId, int offerId, EquipmentSlot? hand)
    {
        lock (_gate)
        {
            if (!_members.TryGetValue(connectionId, out var member))
                return null;

            if (member.Area.Floor.OffersFor(member.Hero.Id).FirstOrDefault(offer => offer.Id == offerId) is not { } found)
                return new StatsPreviewResponse(EquipResult.ItemNotFound, 0, 0, 0, 0, 0, 0, 0, null);

            return Room.ToResponse(member.Hero.Player.PreviewItem(found.Item, hand, VaultContent.Instance));
        }
    }

    public string? Travel(string connectionId, int destination)
    {
        lock (_gate)
        {
            if (!_members.TryGetValue(connectionId, out var member))
                return "You are not in a world.";

            if (member.Area.IsSurface)
                return "There is no waystone in the open world.";

            if (!member.Area.Floor.IsAtWaystone(member.Hero.Id))
                return "Stand next to the way out.";

            Surface(member);
            return null;
        }
    }

    public LiveRestResponse Rest(string connectionId)
    {
        lock (_gate)
        {
            if (!_members.TryGetValue(connectionId, out var member))
                return new LiveRestResponse(false, false, "You are not in a world.", null);

            if (SiteNear(member, ZoneSiteKind.Bed) is not { } bed)
                return new LiveRestResponse(false, false, "Stand next to a bed to rest.", null);

            _world.SetBed(member.Session.Id, member.Area.Key.Zone, bed.At);
            var slept = _world.IsNight && _members.Values.All(other => other.AwayUntil is null && SiteNear(other, ZoneSiteKind.Bed) is not null);

            if (slept)
            {
                _world.SkipToDawn();
                Nightfall();
            }

            SaveWorld();
            member.Hero.Touch();
            member.SentHeroVersion = member.Hero.Version;
            var message = slept ? "You sleep until dawn. You will wake up here." : "You will wake up here.";
            return new LiveRestResponse(true, slept, message, HeroState(member));
        }
    }

    public LiveDepositResponse Stash(string connectionId, int entryId) =>
        Deposit(connectionId, member => _saver.Stash(member.Session, entryId));

    public LiveDepositResponse Unstash(string connectionId, int index) =>
        Deposit(connectionId, member => _saver.Unstash(member.Session, index));

    private LiveDepositResponse Deposit(string connectionId, Func<Member, DepositResult> move)
    {
        lock (_gate)
        {
            if (!_members.TryGetValue(connectionId, out var member))
                return new LiveDepositResponse("You are not in a world.", null);

            if (SiteNear(member, ZoneSiteKind.Deposit) is null)
                return new LiveDepositResponse("Stand next to your deposit chest.", null);

            var result = move(member);
            member.Deposit = ReadDeposit(member);
            member.Hero.Touch();
            member.SentHeroVersion = member.Hero.Version;
            member.SavedHeroVersion = member.Hero.Version;
            _partyVersion++;

            var error = result switch
            {
                DepositResult.Done => null,
                DepositResult.DepositFull => "Your deposit is full.",
                DepositResult.BackpackFull => "Your backpack is full.",
                _ => "That item is gone."
            };

            return new LiveDepositResponse(error, HeroState(member));
        }
    }

    private void Nightfall()
    {
        var might = OverworldClock.MightAt(_world.PlaySeconds);

        foreach (var area in _areas.Values.Where(area => area.IsSurface))
            area.Floor.SetMight(might);

        foreach (var member in _members.Values)
            member.Hero.Touch();
    }

    private void SaveWorld()
    {
        _worldSavedAt = _time;

        foreach (var area in _areas.Values.Where(area => area.IsSurface))
            area.State.SetGraves(GravesOf(area));

        _saver.Save(_world);
    }

    private void SaveChanged()
    {
        foreach (var member in _members.Values)
        {
            if (member.Hero.Version == member.SavedHeroVersion || _time - member.SavedAt < Room.SaveSeconds)
                continue;

            member.SavedHeroVersion = member.Hero.Version;
            member.SavedAt = _time;
            FlushCoins(member);
            _store.Save(member.Session);
        }

        if (_members.Count > 0 && _time - _worldSavedAt >= Room.WorldSaveSeconds)
            SaveWorld();
    }

    private void Notice(Area area, IReadOnlyList<LiveEvent> step)
    {
        if (step.Count == 0)
            return;

        var feats = new Dictionary<Member, LiveFeats>();
        LiveFeats FeatsOf(Member member) => feats.TryGetValue(member, out var found) ? found : feats[member] = new LiveFeats(member.Session.ClassId);

        foreach (var happened in step)
        {
            switch (happened)
            {
                case MonsterSlain slain when MemberOf(slain.HeroId) is { } slayer:
                    var kind = area.Floor.Monsters.FirstOrDefault(monster => monster.Id == slain.MonsterId)?.Kind;
                    FeatsOf(slayer).Slew = true;
                    FeatsOf(slayer).Kills++;
                    if (kind?.IsBoss == true)
                    {
                        FeatsOf(slayer).SlewBoss = true;
                        FeatsOf(slayer).Bosses++;
                    }
                    if (kind?.Id == "mimic")
                        FeatsOf(slayer).Mimics++;
                    if (kind is not null)
                        Hunted(slayer, kind.Id);
                    break;
                case MonsterHit { Result.IsCritical: true } critical when MemberOf(critical.HeroId) is { } striker:
                    FeatsOf(striker).Crits++;
                    break;
                case LootPickedUp { Item.Rarity: Rarity.Exotic } picked when MemberOf(picked.HeroId) is { } finder:
                    FeatsOf(finder).FoundExotic = true;
                    break;
                case LootPickedUp { Item.Rarity: Rarity.Legendary } picked when MemberOf(picked.HeroId) is { } finder:
                    FeatsOf(finder).Legendaries++;
                    break;
                case LiveRewardGranted { ItemId: { } rewardId } reward when MemberOf(reward.HeroId) is { } forger:
                    FeatsOf(forger).DragonTier = Math.Max(FeatsOf(forger).DragonTier, Infrastructure.Content.ItemCatalog.DragonTier(rewardId));
                    break;
                case HeroRewarded rewarded when MemberOf(rewarded.HeroId) is { } earner:
                    earner.PendingCoins += rewarded.Coins;
                    if (rewarded.LevelsGained > 0)
                        FeatsOf(earner).Level = earner.Hero.Player.Level;
                    break;
                case ChestLooted looted when MemberOf(looted.HeroId) is { } looter:
                    looter.PendingCoins += looted.Coins;
                    break;
                case HeroFell fell when MemberOf(fell.HeroId) is { } fallen:
                    fallen.Session.RecordFall();
                    break;
                case LiveVaultConquered:
                    var inside = _members.Values.Where(member => member.Area == area).ToList();
                    foreach (var member in inside)
                        FeatsOf(member).ConqueredTogether = inside.Count > 1;
                    break;
            }
        }

        foreach (var (member, earned) in feats)
            Grant(member, earned);
    }

    private Member? MemberOf(int heroId) => _members.Values.FirstOrDefault(member => member.Hero.Id == heroId);

    private void Grant(Member member, LiveFeats feats)
    {
        if (_trophies is null || feats.IsEmpty)
            return;

        foreach (var trophy in _trophies(member.Session.AccountId, feats))
            member.Trophies.Add(new TrophyResponse(trophy.Id, trophy.Name, trophy.Description));
    }

    private void FlushCoins(Member member)
    {
        if (member.PendingCoins <= 0)
            return;

        var coins = member.PendingCoins;
        member.PendingCoins = 0;
        Grant(member, new LiveFeats(member.Session.ClassId) { Coins = coins });
    }

    private static IReadOnlyList<TrophyResponse>? TakeTrophies(Member member)
    {
        if (member.Trophies.Count == 0)
            return null;

        var taken = member.Trophies.ToList();
        member.Trophies.Clear();
        return taken;
    }

    private LiveSnapshot MonstersFor(Member member, LiveSnapshot shared)
    {
        if (member.SentMonsters is not { } sent || _time - member.MonstersSentAt >= Room.KeyframeSeconds)
        {
            member.SentMonsters = shared.Monsters.ToDictionary(monster => monster.Id);
            member.MonstersSentAt = _time;
            return shared with { Full = true };
        }

        var changed = shared.Monsters.Where(monster => !sent.TryGetValue(monster.Id, out var known) || known != monster).ToList();
        var present = shared.Monsters.Select(monster => monster.Id).ToHashSet();
        var gone = sent.Keys.Where(id => !present.Contains(id)).ToList();

        foreach (var monster in changed)
            sent[monster.Id] = monster;
        foreach (var id in gone)
            sent.Remove(id);

        return shared with { Monsters = changed, Gone = gone.Count == 0 ? null : gone };
    }
}

public sealed record LiveRestResponse(bool Rested, bool Slept, string Message, LiveHeroState? Hero);

public sealed record LiveDepositResponse(string? Error, LiveHeroState? Hero);
