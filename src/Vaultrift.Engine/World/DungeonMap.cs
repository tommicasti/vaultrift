namespace Vaultrift.Engine.World;

public sealed class DungeonMap
{
    private readonly TileType[,] _tiles;

    public DungeonMap(TileType[,] tiles)
    {
        ArgumentNullException.ThrowIfNull(tiles);

        if (tiles.GetLength(0) == 0 || tiles.GetLength(1) == 0)
            throw new ArgumentException("The map must have at least one tile.", nameof(tiles));

        _tiles = (TileType[,])tiles.Clone();
    }

    public bool RoundObstacles { get; set; }

    public Func<Position, TileType?>? Beyond { get; set; }

    public TileType? TileAt(Position position) =>
        IsInside(position) ? _tiles[position.Y, position.X] : Beyond?.Invoke(position);

    public int Width => _tiles.GetLength(1);

    public int Height => _tiles.GetLength(0);

    public bool IsInside(Position position) =>
        position.X >= 0 && position.X < Width &&
        position.Y >= 0 && position.Y < Height;

    public TileType GetTile(Position position)
    {
        if (!IsInside(position))
            throw new ArgumentOutOfRangeException(nameof(position), position, "The position is outside the map.");

        return _tiles[position.Y, position.X];
    }

    public bool IsWalkable(Position position) =>
        IsInside(position) && Tiles.IsWalkable(_tiles[position.Y, position.X]);

    public bool IsLava(Position position) =>
        IsInside(position) && _tiles[position.Y, position.X] == TileType.Lava;

    public bool IsDeepWater(Position position)
    {
        if (!IsWater(position))
            return false;

        for (var dy = -1; dy <= 1; dy++)
            for (var dx = -1; dx <= 1; dx++)
                if (!IsWater(new Position(position.X + dx, position.Y + dy)))
                    return false;

        return true;
    }

    public bool IsWater(Position position) =>
        IsInside(position) && _tiles[position.Y, position.X] == TileType.Water;

    public IReadOnlyList<string> ToRows()
    {
        var rows = new List<string>(Height);

        for (var y = 0; y < Height; y++)
        {
            var row = new char[Width];

            for (var x = 0; x < Width; x++)
                row[x] = SymbolOf(_tiles[y, x]);

            rows.Add(new string(row));
        }

        return rows;
    }

    public static char SymbolOf(TileType tile) => tile switch
    {
        TileType.Wall => '#',
        TileType.Floor => '.',
        TileType.Obstacle => 'o',
        TileType.Lava => 'L',
        TileType.Water => '~',
        TileType.Crystal => 'C',
        TileType.Spores => 'S',
        TileType.CurrentUp => '^',
        TileType.CurrentDown => 'v',
        TileType.CurrentLeft => '<',
        TileType.CurrentRight => '>',
        TileType.Veil => 'F',
        TileType.Structure => 'B',
        TileType.Door => 'D',
        _ => throw new ArgumentOutOfRangeException(nameof(tile), tile, "Unknown tile.")
    };

    public bool IsDoor(Position position) =>
        IsInside(position) && _tiles[position.Y, position.X] == TileType.Door;

    public bool IsCrystal(Position position) =>
        IsInside(position) && _tiles[position.Y, position.X] == TileType.Crystal;

    public bool IsSpores(Position position) =>
        IsInside(position) && _tiles[position.Y, position.X] == TileType.Spores;

    public Direction? CurrentAt(Position position) =>
        IsInside(position) ? Tiles.CurrentDirection(_tiles[position.Y, position.X]) : null;

    internal void SetTile(Position position, TileType tile)
    {
        if (!IsInside(position))
            throw new ArgumentOutOfRangeException(nameof(position), position, "The position is outside the map.");

        _tiles[position.Y, position.X] = tile;
    }

    public static DungeonMap Parse(IReadOnlyList<string> rows)
    {
        ArgumentNullException.ThrowIfNull(rows);

        if (rows.Count == 0)
            throw new ArgumentException("The map must have at least one row.", nameof(rows));

        var width = rows[0].Length;
        var tiles = new TileType[rows.Count, width];

        for (var y = 0; y < rows.Count; y++)
        {
            if (rows[y].Length != width)
                throw new ArgumentException($"Row {y} has length {rows[y].Length}, expected {width}.", nameof(rows));

            for (var x = 0; x < width; x++)
            {
                tiles[y, x] = rows[y][x] switch
                {
                    '#' => TileType.Wall,
                    '.' => TileType.Floor,
                    'o' => TileType.Obstacle,
                    'L' => TileType.Lava,
                    '~' => TileType.Water,
                    'C' => TileType.Crystal,
                    'S' => TileType.Spores,
                    '^' => TileType.CurrentUp,
                    'v' => TileType.CurrentDown,
                    '<' => TileType.CurrentLeft,
                    '>' => TileType.CurrentRight,
                    'F' => TileType.Veil,
                    'B' => TileType.Structure,
                    'D' => TileType.Door,
                    var symbol => throw new ArgumentException($"Unknown symbol '{symbol}' at ({x}, {y}).", nameof(rows))
                };
            }
        }

        return new DungeonMap(tiles);
    }
}