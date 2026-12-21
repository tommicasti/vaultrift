using Vaultrift.Api.Contracts;
using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;

namespace Vaultrift.Api.Realtime;

public sealed record LiveWelcome(
    int HeroId,
    string ClassId,
    string HeroName,
    string? Biome,
    IReadOnlyList<string> Map,
    IReadOnlyList<EquippedItemResponse> Equipment,
    int TicksPerSecond,
    double MonsterWindupSeconds,
    double MonsterStrikeReach,
    LiveHeroState Hero,
    IReadOnlyList<LiveItemView> Items,
    string RoomCode,
    bool IsHost,
    int MaxHeroes,
    IReadOnlyList<LivePartyMember> Party,
    IReadOnlyList<LiveChestView> Chests,
    LiveStairsView? Stairs,
    Guid WorldId,
    bool IsShared,
    double HeroSpeed,
    double HeroRadius,
    string ResumeToken,
    double SprintFactor,
    double CurrentSpeed,
    double FixtureRadius,
    int Protocol,
    LiveOverworldView? Overworld = null);

public sealed record LiveOverworldView(
    string Seed,
    int ZoneX,
    int ZoneY,
    int ZonesPerSide,
    int ZoneSize,
    int Level,
    IReadOnlyList<string> Biomes,
    IReadOnlyList<LiveSiteView> Sites,
    IReadOnlyList<LiveZoneView> Zones,
    bool VolcanoSealed,
    IReadOnlyList<LiveNeighbourView>? Neighbours = null,
    LiveDungeonView? Dungeon = null,
    IReadOnlyList<string>? Resources = null,
    IReadOnlyList<LivePieceView>? Pieces = null,
    int BuildRadius = 0,
    int BuildReach = 0,
    IReadOnlyList<LiveFeatureView>? Features = null);

public sealed record LiveFeatureView(string Kind, string Name, int X, int Y, int Radius, string Biome, IReadOnlyList<LiveTileView> Props);

public sealed record LiveTileView(int X, int Y);

public sealed record LiveShrineView(int ReadyIn);

public sealed record LivePieceView(string Kind, int X, int Y, int Rotation, double? Growth = null);

public sealed record LiveCostView(string ItemId, string Name, int Need, int Have);

public sealed record LiveRecipeView(string Id, ItemResponse Item, int Quantity, IReadOnlyList<LiveCostView> Costs, bool Unlocked, string? Requires, bool CanCraft, string Station);

public sealed record LiveUpgradeView(int EntryId, ItemResponse Item, IReadOnlyList<LiveCostView> Costs, bool CanUpgrade);

public sealed record LiveBenchView(IReadOnlyList<LiveRecipeView> Recipes, IReadOnlyList<LiveUpgradeView> Upgrades);

public sealed record LiveStorageView(int X, int Y, IReadOnlyList<DepositSlotResponse> Items, int Capacity);

public sealed record LiveBuildOption(string Kind, string Name, IReadOnlyList<LiveCostView> Costs, bool CanAfford);

public sealed record LiveDungeonView(string Name, string Biome, int Floor, int Floors);

public sealed record LiveAltarView(string Biome, string BossName, bool Awakened, string RelicName, bool HasRelic, string OfferingName, int Offerings, int Have, bool BossAwake);

public sealed record LivePowerView(string Power, string Name, string Description, string TrophyName, bool Unlocked, bool HasTrophy, bool Chosen);

public sealed record LiveEntranceView(string Name, bool Open, string? Requires);

public sealed record LivePowerState(string Power, string Name, string Description, int ActiveSeconds, int ReadySeconds);

public sealed record LiveOverworldResponse(bool Ok, string Message, LiveHeroState? Hero);

public sealed record LiveNeighbourView(int X, int Y, IReadOnlyList<string> Map, IReadOnlyList<string> Biomes, IReadOnlyList<string>? Resources = null, IReadOnlyList<LivePieceView>? Pieces = null,
    IReadOnlyList<LiveFeatureView>? Features = null, IReadOnlyList<LiveSiteView>? Sites = null);

public sealed record LiveSiteView(string Kind, int X, int Y);

public sealed record LiveZoneView(int X, int Y, string Biome, int Level, IReadOnlyList<string> Landmarks);

public sealed record LiveOverworldHero(
    long Clock,
    int DaySeconds,
    int CycleSeconds,
    bool IsNight,
    int Vision,
    int Light,
    bool SpiritSight,
    bool AtBed,
    bool AtDeposit,
    bool HasBed,
    bool SleepsHere,
    int DepositCapacity,
    IReadOnlyList<DepositSlotResponse>? Deposit,
    LiveAltarView? Altar = null,
    IReadOnlyList<LivePowerView>? Stone = null,
    LiveEntranceView? Entrance = null,
    LivePowerState? Power = null,
    LiveBenchView? Bench = null,
    IReadOnlyList<LiveRecipeView>? Fire = null,
    LiveStorageView? Chest = null,
    IReadOnlyList<LiveBuildOption>? Build = null,
    int FedSeconds = 0,
    int Hunger = 0,
    bool Chilled = false,
    LiveStorageView? Locker = null,
    LiveShrineView? Shrine = null,
    IReadOnlyList<LiveGoalView>? Goals = null,
    string? GoalChapter = null,
    IReadOnlyList<LivePantryView>? Pantry = null,
    string? Weather = null,
    string? FireOut = null,
    IReadOnlyList<LiveRecipeView>? Rack = null,
    LivePlanterView? Planter = null,
    IReadOnlyList<LiveQuestView>? Quests = null);

public sealed record LiveGoalView(string Id, string Title, string Hint, bool Done);

public sealed record LiveQuestView(string Id, string Giver, string Title, string Objective, int Count, int Needed, int Coins, int Experience, string? State, bool GiverNear);

public sealed record LivePantryView(string ItemId, int SpoilsIn);

public sealed record LivePlanterView(string State, int RipeIn, int Berries);

public sealed record LiveChestView(int Id, int X, int Y);

public sealed record LiveStairsView(int X, int Y, bool IsOpen);

public sealed record LivePartyMember(int HeroId, string Name, string ClassId, bool IsHost, IReadOnlyList<EquippedItemResponse> Equipment);

public sealed record LiveHeroState(
    PlayerResponse Player,
    IReadOnlyList<InventoryEntryResponse> Inventory,
    int InventoryCapacity,
    int Floor,
    int FloorCount,
    Difficulty Difficulty,
    int Deaths,
    int DeepestFloor,
    bool IsConquered,
    MerchantResponse? Merchant,
    WaystoneResponse? Waystone,
    TotemResponse? Totem,
    IReadOnlyList<LiveGraveView> Graves,
    LiveOverworldHero? Overworld = null);

public sealed record LiveGraveView(int Id, int X, int Y, int Count, string OwnerName, bool IsMine);

public sealed record LiveItemView(int Id, int X, int Y, ItemResponse Item);

public sealed record LiveSnapshot(
    long Tick,
    double Time,
    IReadOnlyList<LiveHeroView> Heroes,
    IReadOnlyList<LiveMonsterView> Monsters,
    IReadOnlyList<LiveEventView> Events,
    IReadOnlyList<LiveProjectileView> Projectiles,
    LiveHeroState? Hero = null,
    IReadOnlyList<LiveItemView>? Items = null,
    IReadOnlyList<LivePartyMember>? Party = null,
    LiveWelcome? NewFloor = null,
    IReadOnlyList<TrophyResponse>? Trophies = null,
    bool Full = false,
    IReadOnlyList<int>? Gone = null,
    IReadOnlyList<LivePieceView>? Pieces = null);

public sealed record LiveHeroView(
    int Id,
    string Name,
    string ClassId,
    double X,
    double Y,
    double Facing,
    int Health,
    int MaxHealth,
    int Mana,
    int MaxMana,
    bool Moving,
    bool Dead,
    string Attack,
    double Reach,
    double ArcDegrees,
    bool Invisible,
    bool Bulwark,
    bool Fury,
    bool Away,
    string? Look = null,
    int Level = 1);

public sealed record LiveMonsterView(
    int Id,
    string Kind,
    string Name,
    Rarity Rarity,
    int Level,
    bool IsBoss,
    double X,
    double Y,
    double Facing,
    double Radius,
    int Health,
    int MaxHealth,
    bool Awake,
    bool Moving,
    bool Burning,
    bool Frozen,
    bool Enraged = false);

public sealed record LiveProjectileView(int Id, int OwnerId, string Kind, double X, double Y, double Facing, Element? Element);

public sealed record LiveEventView(
    string Type,
    int? HeroId = null,
    int? MonsterId = null,
    int? Amount = null,
    bool Critical = false,
    bool Missed = false,
    int? Experience = null,
    int? Levels = null,
    int? ItemId = null,
    string? ItemName = null,
    string? Ability = null,
    string? SpellId = null,
    Element? Element = null,
    double? X = null,
    double? Y = null,
    double? Radius = null,
    int? ChestId = null,
    IReadOnlyList<int[]>? Tiles = null,
    string? Tile = null,
    int? Phase = null,
    string? Reason = null,
    double? ToX = null,
    double? ToY = null,
    double? Seconds = null);

public sealed record LiveActionResponse(IReadOnlyList<EventResponse> Events, LiveHeroState Hero);
