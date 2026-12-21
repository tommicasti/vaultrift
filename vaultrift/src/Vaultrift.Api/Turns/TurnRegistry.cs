using Vaultrift.Api.Realtime;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Api.Turns;

public enum TurnOpening
{
    Opened,
    Missing,
    NotTurnBased,
    HeroBusy,
    WorldBusy
}

public sealed class TurnRegistry(VaultService vault, RoomRegistry rooms, TimeProvider time)
{
    public const string ClaimPrefix = "turns:";
    public static readonly TimeSpan IdleLimit = TimeSpan.FromMinutes(15);

    private readonly Dictionary<Guid, TurnSession> _sessions = [];
    private readonly Lock _gate = new();

    public int Count
    {
        get
        {
            lock (_gate)
                return _sessions.Count;
        }
    }

    public (TurnOpening Result, TurnSession? Session) Open(Guid accountId, Guid worldId, Guid heroId)
    {
        lock (_gate)
        {
            var now = time.GetUtcNow();

            if (_sessions.GetValueOrDefault(worldId) is { } open && open.AccountId == accountId)
            {
                if (open.Hero.Id == heroId)
                {
                    open.Touch(now);
                    return (TurnOpening.Opened, open);
                }

                Close(open);
            }

            if (_sessions.Values.FirstOrDefault(session => session.Hero.Id == heroId) is { } elsewhere)
                Close(elsewhere);

            if (rooms.IsWorldOpen(worldId))
                return (TurnOpening.WorldBusy, null);

            if (vault.FindWorld(accountId, worldId) is not { } world || vault.FindHero(accountId, heroId) is not { } hero)
                return (TurnOpening.Missing, null);

            if (world.Pace != WorldPace.Turns)
                return (TurnOpening.NotTurnBased, null);

            if (!rooms.TryClaim(ClaimPrefix + heroId, heroId))
                return (TurnOpening.HeroBusy, null);

            hero.MarkPlayed(world.Difficulty);
            var session = new TurnSession(hero, world, now);
            _sessions[worldId] = session;
            Flush(session);
            return (TurnOpening.Opened, session);
        }
    }

    public TurnSession? Find(Guid accountId, Guid worldId)
    {
        lock (_gate)
            return _sessions.GetValueOrDefault(worldId) is { } session && session.AccountId == accountId ? session : null;
    }

    public bool Leave(Guid accountId, Guid worldId)
    {
        lock (_gate)
        {
            if (_sessions.GetValueOrDefault(worldId) is not { } session || session.AccountId != accountId)
                return false;

            Close(session);
            return true;
        }
    }

    public void Release(Guid heroId)
    {
        lock (_gate)
        {
            if (_sessions.Values.FirstOrDefault(session => session.Hero.Id == heroId) is { } session)
                Close(session);
        }
    }

    public void Forget(TurnSession session)
    {
        ArgumentNullException.ThrowIfNull(session);

        lock (_gate)
        {
            if (_sessions.GetValueOrDefault(session.Id) == session)
                _sessions.Remove(session.Id);

            lock (session.Game)
                session.MarkClosed();

            rooms.Release(ClaimPrefix + session.Hero.Id);
        }
    }

    public int Sweep()
    {
        lock (_gate)
        {
            var now = time.GetUtcNow();
            var idle = _sessions.Values.Where(session => now - session.LastUsed > IdleLimit).ToList();

            foreach (var session in idle)
                Close(session);

            return idle.Count;
        }
    }

    public void CloseAll()
    {
        lock (_gate)
        {
            foreach (var session in _sessions.Values.ToList())
                Close(session);
        }
    }

    public void Flush(TurnSession session)
    {
        ArgumentNullException.ThrowIfNull(session);

        lock (session.Game)
        {
            if (session.IsClosed)
                return;

            session.Capture(time.GetUtcNow());
            vault.Save(session.Hero);
            vault.Save(session.World);
        }
    }

    private void Close(TurnSession session)
    {
        _sessions.Remove(session.Id);

        try
        {
            Flush(session);
        }
        finally
        {
            lock (session.Game)
                session.MarkClosed();

            rooms.Release(ClaimPrefix + session.Hero.Id);
        }
    }
}
