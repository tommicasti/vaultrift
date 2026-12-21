using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Randomness;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Levels;

namespace Vaultrift.Infrastructure.Overworld;

public static class OverworldDungeon
{
    public const int FirstId = 200_000;
    public const int IdsPerFloor = 1000;
    public const int ChestsPerFloor = 2;
    public const int GuardianLevelBonus = 2;

    public static int FloorsOf(ulong seed, OverworldBiome biome) =>
        biome == OverworldBiome.Volcano ? 1 : OverworldProgress.DungeonFloors(seed, biome);

    public static Floor Create(ulong seed, OverworldBiome biome, int number, int level, bool guardianReady)
    {
        var floors = FloorsOf(seed, biome);
        ArgumentOutOfRangeException.ThrowIfLessThan(number, 1);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(number, floors);

        var firstId = FirstId + (int)biome * 10 * IdsPerFloor + number * IdsPerFloor;

        if (biome == OverworldBiome.Volcano)
            return Rift(firstId, level, guardianReady);

        var dungeon = BiomeCatalog.Get(OverworldProgress.StepOf(biome)!.DungeonBiomeId);
        var random = new SeededRandom(seed ^ ((ulong)((int)biome + 1) * 0xD1B54A32D192ED03UL) ^ ((ulong)number * 0x9E3779B97F4A7C15UL));
        var layout = FloorGenerator.Generate(random, obstacleDensity: dungeon.ObstacleDensity, terrain: dungeon.Terrain);
        var map = layout.Map;
        var start = layout.StartRoom.Center;
        var stairs = layout.BossRoom.Center;
        var occupied = new HashSet<Position> { start, stairs };
        var nextId = firstId;
        var floorLevel = level + number - 1;
        var equivalent = OverworldCatalog.FloorOf(floorLevel);
        var enemies = new List<Enemy>();
        var last = number == floors;

        if (last && guardianReady)
        {
            var at = Free(map, layout.BossRoom, occupied, random) ?? stairs;
            occupied.Add(at);
            enemies.Add(new Enemy(nextId++, at, BestiaryCatalog.Get(dungeon.BossId), Rarity.Epic, floorLevel + GuardianLevelBonus));
        }

        foreach (var room in layout.Rooms.Where(room => room != layout.StartRoom))
        {
            var count = random.Next(1, VaultFloors.MaxMonstersPerRoom(equivalent) + 1);

            for (var index = 0; index < count && Free(map, room, occupied, random) is { } position; index++)
            {
                occupied.Add(position);
                var kind = BestiaryCatalog.Get(random.Pick(VaultFloors.MonstersFor(dungeon, equivalent)));
                enemies.Add(new Enemy(nextId++, position, kind, OverworldPopulation.RollRarity(random, floorLevel), floorLevel));
            }
        }

        var chests = new List<Chest>();
        var chestRooms = layout.Rooms.Where(room => room != layout.StartRoom).ToList();

        for (var index = 0; index < ChestsPerFloor && chestRooms.Count > 0; index++)
        {
            if (Free(map, random.Pick(chestRooms), occupied, random) is not { } position)
                continue;

            occupied.Add(position);
            chests.Add(new Chest(position));
        }

        var exit = Exit(map, start, occupied);
        return new Floor(map, start, enemies, [], stairs, dungeon.Id, chests, null, exit);
    }

    private static Floor Rift(int firstId, int level, bool guardianReady)
    {
        var arena = RiftArena.Create(firstId, Math.Max(0, level - VaultFloors.FinalFloor));
        return guardianReady ? arena : arena with { Enemies = [] };
    }

    private static Position? Exit(DungeonMap map, Position start, HashSet<Position> occupied)
    {
        foreach (var direction in new[] { Direction.Up, Direction.Right, Direction.Left, Direction.Down })
        {
            var tile = start.Move(direction);

            if (!map.IsWalkable(tile) || occupied.Contains(tile))
                continue;

            occupied.Add(tile);
            return tile;
        }

        return null;
    }

    private static Position? Free(DungeonMap map, Room room, HashSet<Position> occupied, IRandom random)
    {
        var free = room.Tiles().Where(tile => map.IsWalkable(tile) && !map.IsLava(tile) && !occupied.Contains(tile)).ToList();
        return free.Count == 0 ? null : random.Pick(free);
    }
}
