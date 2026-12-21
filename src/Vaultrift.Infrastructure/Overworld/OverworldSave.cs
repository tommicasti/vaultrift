using System.Text.Json;
using Vaultrift.Engine.Persistence;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Infrastructure.Overworld;

public sealed record OverworldSave(
    int Version,
    ulong Seed,
    long PlaySeconds,
    IReadOnlyList<string>? BossesBeaten = null,
    IReadOnlyList<OverworldBed>? Beds = null,
    IReadOnlyList<ZoneSave>? Zones = null,
    IReadOnlyList<int>? Visited = null,
    IReadOnlyList<string>? Awakened = null,
    IReadOnlyList<string>? Powers = null,
    IReadOnlyList<HeroPowerSave>? HeroPowers = null,
    IReadOnlyList<GuardianSave>? Guardians = null,
    IReadOnlyList<FedSave>? Fed = null,
    IReadOnlyList<PrayerSave>? Prayers = null,
    IReadOnlyList<GoalSave>? Goals = null,
    IReadOnlyList<PantrySave>? Pantry = null,
    IReadOnlyList<QuestSave>? Quests = null)
{
    public const int CurrentVersion = 1;

    public string ToJson() => JsonSerializer.Serialize(this, HeroSave.Options);

    public static OverworldSave FromJson(string json)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(json);

        var save = JsonSerializer.Deserialize<OverworldSave>(json, HeroSave.Options) ?? throw new InvalidDataException("The open world save is empty.");

        return save.Version == CurrentVersion ? save : throw new InvalidDataException($"Unsupported open world save version {save.Version}.");
    }
}

public sealed record OverworldBed(Guid Hero, int Zone, int X, int Y);

public sealed record HeroPowerSave(Guid Hero, string? Chosen, long ActiveUntil, long ReadyAt);

public sealed record GuardianSave(string Biome, long BeatenAt);

public sealed record ZoneSave(
    int Zone,
    long LeftAt,
    int Generation,
    IReadOnlyList<int>? ClearedCamps = null,
    IReadOnlyList<OverworldGrave>? Graves = null,
    IReadOnlyList<HarvestSave>? Harvested = null,
    IReadOnlyList<PieceSave>? Pieces = null,
    IReadOnlyList<LootedSave>? Looted = null);

public sealed record LootedSave(int Chest, long At);

public sealed record PrayerSave(Guid Hero, int Zone, long ReadyAt);

public sealed record HarvestSave(int X, int Y, long At);

public sealed record PieceSave(string Kind, int X, int Y, int Rotation, IReadOnlyList<DepositItem>? Items = null, Guid? Owner = null, long? Since = null);

public sealed record FedSave(Guid Hero, long Until);

public sealed record GoalSave(Guid Hero, IReadOnlyList<string> Done);

public sealed record PantrySave(Guid Hero, string Item, long SpoilsAt);

public sealed record QuestSave(Guid Hero, string Quest, int Count, bool Done);

public sealed record OverworldGrave(Guid Owner, string OwnerName, int X, int Y, IReadOnlyList<GraveItemSnapshot> Items);
