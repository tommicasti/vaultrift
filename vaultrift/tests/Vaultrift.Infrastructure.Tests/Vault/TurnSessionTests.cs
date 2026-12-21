using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Accounts;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Persistence;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Infrastructure.Tests.Vault;

public sealed class TurnSessionTests
{
    private const string PotionId = "potion-healing";
    private static readonly DateTimeOffset Now = new(2026, 12, 2, 22, 0, 0, TimeSpan.Zero);
    private readonly MemoryVaultRepository _vault = new();
    private readonly Guid _account = Guid.NewGuid();

    private VaultService Service() => new(_vault, new MemoryAccountRepository(), new MemorySaveRepository());

    private (VaultService Service, HeroSession Hero, WorldSession World) TurnWorld(Difficulty difficulty = Difficulty.Normal)
    {
        var service = Service();
        var hero = service.CreateHero(_account, ClassCatalog.Find("knight")!, "Casti")!;
        var world = service.CreateWorld(_account, difficulty, "knight", WorldPace.Turns)!;
        return (service, hero, world);
    }

    private static Direction? FreeStep(Game game)
    {
        foreach (var direction in new[] { Direction.Up, Direction.Right, Direction.Down, Direction.Left })
        {
            var next = game.Player.Position.Move(direction);

            if (game.Map.IsWalkable(next) && game.Enemies.All(enemy => enemy.IsDead || enemy.Position != next) && game.Stairs != next)
                return direction;
        }

        return null;
    }

    [Fact]
    public void ANewWorldIsPlayedInRealTimeUnlessItAsksForTurns()
    {
        var service = Service();

        var live = service.CreateWorld(_account, Difficulty.Normal, "knight")!;
        var turns = service.CreateWorld(_account, Difficulty.Normal, "knight", WorldPace.Turns)!;

        Assert.Equal(WorldPace.Realtime, live.Pace);
        Assert.Equal(WorldPace.Turns, turns.Pace);
        Assert.Equal(WorldPace.Turns, service.Contents(_account).Worlds.Single(world => world.Id == turns.Id).Pace);
    }

    [Fact]
    public void AnOlderWorldSaveWithoutAPaceIsRealTime()
    {
        const string json = """{"Version":1,"RandomState":7,"ClassId":"knight","Difficulty":"Normal","Biomes":["crypt"],"Floor":1,"DeepestFloor":1}""";

        var save = WorldSave.FromJson(json);

        Assert.Equal(WorldPace.Realtime, save.Pace);
        Assert.Null(save.Turns);
    }

    [Fact]
    public void ATurnSessionPlaysTheHeroOfTheVaultOnTheFirstFloor()
    {
        var (_, hero, world) = TurnWorld();

        var session = new TurnSession(hero, world, Now);

        Assert.Same(hero.Player, session.Game.Player);
        Assert.Equal(1, session.Game.FloorNumber);
        Assert.Equal(world.Id, session.Id);
        Assert.Equal(Difficulty.Normal, session.Game.Difficulty);
    }

    [Fact]
    public void ARealTimeWorldCannotBePlayedInTurns()
    {
        var service = Service();
        var hero = service.CreateHero(_account, ClassCatalog.Find("knight")!, "Casti")!;
        var world = service.CreateWorld(_account, Difficulty.Normal, "knight")!;

        Assert.Throws<ArgumentException>(() => new TurnSession(hero, world, Now));
    }

    [Fact]
    public void TheTurnSnapshotSurvivesASaveAndResumesWhereTheHeroStood()
    {
        var (service, hero, world) = TurnWorld();
        var session = new TurnSession(hero, world, Now);
        var step = FreeStep(session.Game);
        Assert.NotNull(step);

        session.Game.MovePlayer(step!.Value);
        var stood = session.Game.Player.Position;
        var enemies = session.Game.Enemies.Count;
        session.Capture(Now);
        service.Save(hero);
        service.Save(world);

        var again = new TurnSession(service.FindHero(_account, hero.Id)!, service.FindWorld(_account, world.Id)!, Now);

        Assert.Equal(stood, again.Game.Player.Position);
        Assert.Equal(enemies, again.Game.Enemies.Count);
        Assert.Equal(WorldPace.Turns, again.World.Pace);
        Assert.NotNull(again.World.Turns);
    }

    [Fact]
    public void KeepingTheSnapshotMovesTheWorldCardToTheFloorReached()
    {
        var (_, hero, world) = TurnWorld();
        var session = new TurnSession(hero, world, Now);
        var snapshot = session.Game.Capture() with { FloorNumber = 4, DeepestFloor = 5, ClearedFloors = [1, 2, 3, 4], TotemUses = 2 };

        world.Keep(snapshot);

        Assert.Equal(4, world.Floor);
        Assert.Equal(5, world.DeepestFloor);
        Assert.True(world.IsCleared(3));
        Assert.Equal(2, world.TotemUses);
    }

    [Fact]
    public void ARealTimeWorldRefusesATurnSnapshot()
    {
        var (service, hero, world) = TurnWorld();
        var live = service.CreateWorld(_account, Difficulty.Normal, "knight")!;
        var snapshot = new TurnSession(hero, world, Now).Game.Capture();

        Assert.Throws<InvalidOperationException>(() => live.Keep(snapshot));
    }

    [Fact]
    public void TheHeroKeepsWhatItGainedInTurnsInTheVault()
    {
        var (service, hero, world) = TurnWorld();
        var session = new TurnSession(hero, world, Now);

        var before = hero.Player.Inventory.Entries.Sum(entry => entry.Quantity);

        Assert.True(session.Game.Player.Inventory.TryAdd(new ItemInstance(ItemCatalog.Get(PotionId))));
        session.Capture(Now);
        service.Save(hero);

        Assert.Equal(before + 1, service.FindHero(_account, hero.Id)!.Player.Inventory.Entries.Sum(entry => entry.Quantity));
    }

    [Fact]
    public void TheDungeonOfATurnWorldStaysTheSameWhenItIsResumed()
    {
        var (service, hero, world) = TurnWorld();
        var first = new TurnSession(hero, world, Now);
        var map = first.Game.Map.ToRows();
        first.Capture(Now);
        service.Save(world);

        var again = new TurnSession(hero, service.FindWorld(_account, world.Id)!, Now);

        Assert.Equal(map, again.Game.Map.ToRows());
        Assert.Equal(TileType.Floor, again.Game.Map.GetTile(again.Game.Player.Position));
    }
}
