using Vaultrift.Engine.Combat;
using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Randomness;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;

namespace Vaultrift.Engine.Tests.Realtime;

public sealed class LiveTacticsTests
{
    private static readonly string[] Field =
    [
        "##############################",
        "#............................#",
        "#............................#",
        "#............................#",
        "#............................#",
        "#............................#",
        "#............................#",
        "#............................#",
        "#............................#",
        "##############################"
    ];

    private static readonly string[] Walled =
    [
        "##############################",
        "#..............#.............#",
        "#..............#.............#",
        "#..............#.............#",
        "#............................#",
        "##############################"
    ];

    private static readonly Stats HeroStats = new(maxHealth: 400, attack: 1, defense: 50);
    private static readonly Stats WolfStats = new(maxHealth: 40, attack: 1, defense: 0);

    private sealed class NeverLucky : IRandom
    {
        public double NextDouble() => 0.99;
    }

    private static LiveFloor Floor(string[] map) => new(DungeonMap.Parse(map), new Position(2, 2), new NeverLucky());

    private static void Run(LiveFloor floor, double seconds, List<LiveEvent>? events = null)
    {
        for (var tick = 0; tick < seconds * LiveRules.TicksPerSecond; tick++)
        {
            var happened = floor.Step();
            events?.AddRange(happened);
        }
    }

    [Fact]
    public void AWoundedMonsterBacksOffAndWakesItsSleepingFriends()
    {
        var floor = Floor(Field);
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        hero.Position = new Vector(8, 4);
        var wolf = floor.AddMonster(new Enemy(9, new Position(10, 4), WolfStats));
        var friend = floor.AddMonster(new Enemy(10, new Position(16, 4), WolfStats));
        Run(floor, 1);
        Assert.True(wolf.IsAwake);
        Assert.False(friend.IsAwake);

        wolf.TakeDamage(wolf.MaxHealth * 85 / 100);
        var before = wolf.Position.DistanceTo(hero.Position);
        var events = new List<LiveEvent>();
        Run(floor, 1.2, events);

        Assert.Equal(MonsterTactic.Retreat, wolf.Tactic);
        Assert.True(wolf.Position.DistanceTo(hero.Position) > before + 1);
        Assert.True(friend.IsAwake);
        Assert.Contains(events, e => e is MonsterWoke woke && woke.MonsterId == friend.Id);
    }

    [Fact]
    public void AfterBackingOffAWoundedMonsterComesBackAndCannotRunAgainAtOnce()
    {
        var floor = Floor(Field);
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        hero.Position = new Vector(8, 4);
        var wolf = floor.AddMonster(new Enemy(9, new Position(10, 4), WolfStats));
        Run(floor, 1);
        wolf.TakeDamage(wolf.MaxHealth * 85 / 100);
        Run(floor, 0.5);
        Assert.Equal(MonsterTactic.Retreat, wolf.Tactic);

        Run(floor, MonsterTactics.RetreatSeconds + 0.5);

        Assert.NotEqual(MonsterTactic.Retreat, wolf.Tactic);
        Assert.True(wolf.IsAwake);
    }

    [Fact]
    public void ABossNeverBacksOff()
    {
        var floor = Floor(Field);
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        hero.Position = new Vector(8, 4);
        var ogre = floor.AddMonster(new Enemy(9, new Position(10, 4), new EnemyKind("ogre", "Ogre", WolfStats, isBoss: true)));
        floor.AddMonster(new Enemy(10, new Position(14, 4), WolfStats));
        Run(floor, 1);
        ogre.TakeDamage(ogre.MaxHealth * 90 / 100);

        Run(floor, 2);

        Assert.NotEqual(MonsterTactic.Retreat, ogre.Tactic);
    }

    [Fact]
    public void TwoAttackersEndUpOnDifferentSidesInsteadOfInALine()
    {
        var floor = Floor(Field);
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        hero.Position = new Vector(6, 4);
        var first = floor.AddMonster(new Enemy(8, new Position(9, 4), WolfStats));
        var second = floor.AddMonster(new Enemy(9, new Position(10, 4), WolfStats));

        Run(floor, 5);

        var a = first.Position - hero.Position;
        var b = second.Position - hero.Position;
        var angle = Math.Acos(Math.Clamp((a.X * b.X + a.Y * b.Y) / (a.Length * b.Length), -1, 1));
        Assert.True(angle > Math.PI / 3, $"angle {angle * 180 / Math.PI:0} degrees");
        Assert.True(b.Length < 2.5);
    }

    [Fact]
    public void AMonsterThatLosesSightGoesToWhereItLastSawTheHeroBeforeGivingUp()
    {
        var floor = Floor(Walled);
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        hero.Position = new Vector(13, 2);
        var wolf = floor.AddMonster(new Enemy(9, new Position(12, 2), WolfStats));
        Run(floor, 0.5);
        Assert.True(wolf.IsAwake);

        hero.Position = new Vector(16, 2);
        wolf.LastSeenAt = new Vector(14, 2);
        wolf.LastSawTarget = floor.Time - LiveRules.LoseSightSeconds - 0.1;
        Run(floor, 1.5);

        Assert.True(wolf.IsAwake);
        Assert.False(wolf.IsReturning);
        Assert.True(wolf.Position.DistanceTo(new Vector(14, 2)) < 0.6, $"wolf at {wolf.Position.X:0.0},{wolf.Position.Y:0.0}");

        Run(floor, MonsterTactics.SearchSeconds);
        Assert.True(wolf.IsReturning || !wolf.IsAwake);
    }
}
