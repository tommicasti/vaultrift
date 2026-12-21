namespace Vaultrift.Infrastructure.Overworld;

public sealed class ZoneState
{
    public const int RespawnSeconds = 20 * 60;

    private readonly SortedSet<int> _clearedCamps = [];
    private readonly List<OverworldGrave> _graves = [];
    private readonly Dictionary<(int X, int Y), long> _harvested = [];
    private readonly List<PieceSave> _pieces = [];
    private readonly Dictionary<int, long> _looted = [];

    public ZoneState(int zone)
    {
        Zone = zone;
    }

    public int Zone { get; }

    public long LeftAt { get; private set; }

    public int Generation { get; private set; }

    public IReadOnlyCollection<int> ClearedCamps => _clearedCamps;

    public IReadOnlyList<OverworldGrave> Graves => _graves;

    public IReadOnlyDictionary<(int X, int Y), long> Harvested => _harvested;

    public IReadOnlyList<PieceSave> Pieces => _pieces;

    public int PiecesVersion { get; private set; }

    public IReadOnlyDictionary<int, long> Looted => _looted;

    public bool IsEmpty => _clearedCamps.Count == 0 && _graves.Count == 0 && Generation == 0 && _harvested.Count == 0 && _pieces.Count == 0 && _looted.Count == 0;

    public bool IsLooted(int chest) => _looted.ContainsKey(chest);

    public void Loot(int chest, long playSeconds) => _looted[chest] = playSeconds;

    public int Restock(long playSeconds, int refillSeconds)
    {
        var full = _looted.Where(pair => playSeconds - pair.Value >= refillSeconds).Select(pair => pair.Key).ToList();

        foreach (var chest in full)
            _looted.Remove(chest);

        return full.Count;
    }

    public void Harvest(int x, int y, long playSeconds) => _harvested[(x, y)] = playSeconds;

    public int Regrow(long playSeconds, int regrowSeconds)
    {
        var grown = _harvested.Where(pair => playSeconds - pair.Value >= regrowSeconds).Select(pair => pair.Key).ToList();

        foreach (var tile in grown)
            _harvested.Remove(tile);

        return grown.Count;
    }

    public PieceSave? PieceAt(int x, int y, Func<PieceSave, bool> layer) => _pieces.FirstOrDefault(piece => piece.X == x && piece.Y == y && layer(piece));

    public void AddPiece(PieceSave piece)
    {
        _pieces.Add(piece);
        PiecesVersion++;
    }

    public void RemovePiece(PieceSave piece)
    {
        _pieces.Remove(piece);
        PiecesVersion++;
    }

    public void ReplacePiece(PieceSave before, PieceSave after)
    {
        var index = _pieces.IndexOf(before);

        if (index < 0)
            return;

        _pieces[index] = after;
        PiecesVersion++;
    }

    public bool IsCleared(int camp) => _clearedCamps.Contains(camp);

    public void Clear(int camp) => _clearedCamps.Add(camp);

    public void Leave(long playSeconds) => LeftAt = playSeconds;

    public bool Refresh(long playSeconds)
    {
        if (_clearedCamps.Count == 0 || playSeconds - LeftAt < RespawnSeconds)
            return false;

        _clearedCamps.Clear();
        Generation++;
        return true;
    }

    public void SetGraves(IEnumerable<OverworldGrave> graves)
    {
        ArgumentNullException.ThrowIfNull(graves);
        _graves.Clear();
        _graves.AddRange(graves);
    }

    public void ForgetGravesOf(Guid owner) => _graves.RemoveAll(grave => grave.Owner == owner);

    public ZoneSave ToSave() =>
        new(Zone, LeftAt, Generation, _clearedCamps.Count > 0 ? [.. _clearedCamps] : null, _graves.Count > 0 ? [.. _graves] : null,
            _harvested.Count > 0 ? _harvested.Select(pair => new HarvestSave(pair.Key.X, pair.Key.Y, pair.Value)).ToList() : null,
            _pieces.Count > 0 ? [.. _pieces] : null,
            _looted.Count > 0 ? _looted.Select(pair => new LootedSave(pair.Key, pair.Value)).ToList() : null);

    public static ZoneState FromSave(ZoneSave save)
    {
        ArgumentNullException.ThrowIfNull(save);

        var state = new ZoneState(save.Zone) { LeftAt = save.LeftAt, Generation = save.Generation };

        foreach (var camp in save.ClearedCamps ?? [])
            state._clearedCamps.Add(camp);

        state._graves.AddRange(save.Graves ?? []);
        state._pieces.AddRange(save.Pieces ?? []);

        foreach (var harvest in save.Harvested ?? [])
            state._harvested[(harvest.X, harvest.Y)] = harvest.At;

        foreach (var looted in save.Looted ?? [])
            state._looted[looted.Chest] = looted.At;
        return state;
    }
}
