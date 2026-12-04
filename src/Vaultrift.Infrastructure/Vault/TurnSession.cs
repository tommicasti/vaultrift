using Vaultrift.Engine.Gameplay;
using Vaultrift.Infrastructure.Levels;
using Vaultrift.Infrastructure.Persistence;

namespace Vaultrift.Infrastructure.Vault;

public sealed class TurnSession
{
    public TurnSession(HeroSession hero, WorldSession world, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(hero);
        ArgumentNullException.ThrowIfNull(world);

        if (world.Pace != WorldPace.Turns)
            throw new ArgumentException("The world is not turn-based.", nameof(world));

        if (hero.AccountId != world.AccountId)
            throw new ArgumentException("The hero and the world belong to different accounts.", nameof(hero));

        Hero = hero;
        World = world;
        var loot = new VaultLoot(world.Random);
        Game = world.Turns is { } snapshot
            ? Game.Resume(snapshot, hero.Player, VaultContent.Instance, world.Floors, world.Random, loot)
            : new Game(hero.Player, world.Floors, world.Random, loot) { Difficulty = world.Difficulty };
        LastUsed = now;
        SavedAt = now;
    }

    public HeroSession Hero { get; }

    public WorldSession World { get; }

    public Game Game { get; }

    public Guid Id => World.Id;

    public Guid AccountId => World.AccountId;

    public DateTimeOffset LastUsed { get; private set; }

    public DateTimeOffset SavedAt { get; private set; }

    public bool IsClosed { get; private set; }

    public bool HurtOnFloor { get; set; }

    public string? BiomeOf(int floor) => World.BiomeOf(floor);

    public void Touch(DateTimeOffset now)
    {
        if (now > LastUsed)
            LastUsed = now;
    }

    public void Capture(DateTimeOffset now)
    {
        World.Keep(Game.Capture());
        SavedAt = now;
    }

    public void MarkClosed() => IsClosed = true;
}
