using Vaultrift.Api.Contracts;
using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Realtime;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Api.Realtime;

public interface ILiveRoom
{
    string Code { get; }

    string HostConnectionId { get; }

    bool IsShared { get; }

    Guid WorldId { get; }

    string? EndedMessage { get; }

    DateTimeOffset LastInputAt { get; }

    IReadOnlyList<string> Connections { get; }

    bool IsFull { get; }

    LiveWelcome? Enter(string connectionId, HeroSession session, DateTimeOffset now);

    bool Park(string connectionId, DateTimeOffset now);

    bool HasToken(string token);

    (string Previous, LiveWelcome Welcome)? Resume(string token, Guid accountId, string connectionId, DateTimeOffset now);

    IReadOnlyList<string> ExpiredAway(DateTimeOffset now);

    void Leave(string connectionId);

    void Close();

    Guid? HeroOf(string connectionId);

    void SetInput(string connectionId, HeroInput input, DateTimeOffset now);

    IReadOnlyList<(string ConnectionId, LiveSnapshot Snapshot)> Advance(int ticks);

    LiveActionResponse? Act(string connectionId, Func<LiveAct, TurnResult> action, DateTimeOffset now);

    StatsPreviewResponse? Preview(string connectionId, int entryId, EquipmentSlot? hand);

    StatsPreviewResponse? PreviewOffer(string connectionId, int offerId, EquipmentSlot? hand);

    string? Travel(string connectionId, int destination);
}
