using Vaultrift.Engine.Combat;
using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Randomness;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;

namespace Vaultrift.Engine.Tests.Realtime;

public sealed class BossMoveTests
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

    private static readonly Stats HeroStats = new(maxHealth: 900, attack: 1, defense: 0);
    private static readonly Stats BossStats = new(maxHealth: 400, attack: 8, defense: 0);
    private static readonly Stats ImpStats = new(maxHealth: 40, attack: 4, defense: 0);

    private sealed class NeverLucky : IRandom
    {
        public double NextDouble() => 0.99;
    }

    private static LiveFloor Floor() => new(DungeonMap.Parse(Field), new Position(2, 2), new NeverLucky());

    private static EnemyKind Boss(params BossMove[] moves) => new("ogre", "Ogre", BossStats, isBoss: true) { Moves = moves };

    private static List<LiveEvent> Run(LiveFloor floor, double seconds, Func<IReadOnlyList<LiveEvent>, bool>? stop = null)
    {
        var all = new List<LiveEvent>();

        for (var tick = 0; tick < seconds * LiveRules.TicksPerSecond; tick++)
        {
            var step = floor.Step();
            all.AddRange(step);

            if (stop?.Invoke(step) == true)
                break;
        }

        return all;
    }

    private static bool Telegraphed(IReadOnlyList<LiveEvent> step) => step.Any(e => e is BossMoveTelegraphed);

    private static bool Landed(IReadOnlyList<LiveEvent> step) => step.Any(e => e is BossMoveLanded);

    [Fact]
    public void TheRulesRotateMovesAndKeepTheSlamForCloseRange()
    {
        BossMove[] moves = [BossMove.Slam, BossMove.Charge];

        Assert.Equal(BossMove.Slam, BossMoveRules.Pick(moves, 0, 2));
        Assert.Equal(BossMove.Charge, BossMoveRules.Pick(moves, 1, 2));
        Assert.Equal(BossMove.Charge, BossMoveRules.Pick(moves, 0, 6));
        Assert.Null(BossMoveRules.Pick([BossMove.Slam], 0, 6));
        Assert.Null(BossMoveRules.Pick([], 0, 1));
        Assert.True(BossMoveRules.Enrages(50, 100));
        Assert.False(BossMoveRules.Enrages(51, 100));
        Assert.False(BossMoveRules.Enrages(0, 100));
        Assert.True(BossMoveRules.TelegraphFor(true) < BossMoveRules.TelegraphFor(false));
        Assert.True(BossMoveRules.CooldownFor(true) < BossMoveRules.CooldownFor(false));
    }

    [Fact]
    public void ASlamIsAnnouncedFirstAndHitsTheHeroWhoStaysInTheCircle()
    {
        var floor = Floor();
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        hero.Position = new Vector(8, 4);
        var boss = floor.AddMonster(new Enemy(9, new Position(10, 4), Boss(BossMove.Slam)));

        var before = Run(floor, 4, Telegraphed);
        var telegraph = Assert.Single(before.OfType<BossMoveTelegraphed>());
        Assert.Equal(BossMove.Slam, telegraph.Move);
        Assert.Equal(BossMoveRules.SlamRadius, telegraph.Radius);
        Assert.Equal(BossMove.Slam, boss.PendingMove);

        var health = hero.Health;
        var landing = Run(floor, 2, Landed);

        Assert.Contains(landing, e => e is BossMoveLanded);
        Assert.Contains(landing, e => e is HeroHit hit && hit.MonsterId == boss.Id);
        Assert.True(hero.Health < health);
        Assert.Null(boss.PendingMove);
    }

    [Fact]
    public void SteppingOutOfTheCircleDodgesTheSlam()
    {
        var floor = Floor();
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        hero.Position = new Vector(8, 4);
        var boss = floor.AddMonster(new Enemy(9, new Position(10, 4), Boss(BossMove.Slam)));
        Run(floor, 4, Telegraphed);

        hero.Position = new Vector(8 - BossMoveRules.SlamRadius - 1.5, 4);
        var landing = Run(floor, 2, Landed);

        Assert.Contains(landing, e => e is BossMoveLanded);
        Assert.DoesNotContain(landing, e => e is HeroHit hit && hit.MonsterId == boss.Id);
    }

    [Fact]
    public void AChargeRunsAlongTheLineAndStopsBeforeTheWall()
    {
        var floor = Floor();
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        hero.Position = new Vector(20, 4);
        var boss = floor.AddMonster(new Enemy(9, new Position(14, 4), Boss(BossMove.Charge)));
        boss.IsAwake = true;

        var telegraph = Run(floor, 4, Telegraphed).OfType<BossMoveTelegraphed>().Single();
        Assert.Equal(BossMove.Charge, telegraph.Move);
        Assert.True(telegraph.ToX > hero.Position.X);
        Assert.True(telegraph.ToX <= Field[0].Length - 1.5);

        var landing = Run(floor, 2, Landed);

        Assert.Contains(landing, e => e is HeroHit hit && hit.MonsterId == boss.Id);
        Assert.Equal(telegraph.ToX, boss.Position.X, 1);
    }

    [Fact]
    public void AVolleyFiresAFanOfBoltsThatHurtTheHero()
    {
        var floor = Floor();
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        hero.Position = new Vector(6, 4);
        var boss = floor.AddMonster(new Enemy(9, new Position(12, 4), Boss(BossMove.Volley)));
        boss.IsAwake = true;
        Run(floor, 4, Telegraphed);
        Run(floor, 2, Landed);

        Assert.Equal(BossMoveRules.VolleyBolts, floor.Projectiles.Count(bolt => bolt.Kind == ProjectileKind.Bolt));

        var flight = Run(floor, 1.5);

        Assert.Contains(flight, e => e is HeroHit hit && hit.MonsterId == boss.Id);
    }

    [Fact]
    public void AtHalfHealthTheBossEnragesOnceGetsFasterAndCallsForHelp()
    {
        var floor = Floor();
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        hero.Position = new Vector(8, 4);
        var boss = floor.AddMonster(new Enemy(9, new Position(10, 4), Boss(BossMove.Slam)));
        var guard = floor.AddMonster(new Enemy(10, new Position(18, 7), ImpStats));
        Run(floor, 0.5);
        Assert.False(guard.IsAwake);
        var speed = boss.Speed;

        boss.TakeDamage(boss.MaxHealth / 2 + 1);
        var events = Run(floor, 3);

        Assert.True(boss.IsEnraged);
        Assert.Single(events.OfType<BossEnraged>());
        Assert.True(boss.Speed > speed);
        Assert.Contains(events, e => e is MonsterWoke woke && woke.MonsterId == guard.Id);
    }

    [Fact]
    public void ABossWithoutMovesFightsAsBefore()
    {
        var floor = Floor();
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        hero.Position = new Vector(8, 4);
        floor.AddMonster(new Enemy(9, new Position(10, 4), Boss()));

        var events = Run(floor, 4);

        Assert.DoesNotContain(events, e => e is BossMoveTelegraphed);
        Assert.Contains(events, e => e is HeroHit);
    }

    [Fact]
    public void AnArcherStepsBackWhenCrowdedAndShootsFromRange()
    {
        var floor = Floor();
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        hero.Position = new Vector(10, 4);
        var imp = floor.AddMonster(new Enemy(9, new Position(12, 4), new EnemyKind("imp", "Imp", ImpStats) { ShotRange = 6 }));

        var events = Run(floor, 4);

        Assert.True(imp.Position.DistanceTo(hero.Position) >= BossMoveRules.KeepAway - 0.2);
        Assert.Contains(events, e => e is MonsterWindup windup && windup.MonsterId == imp.Id);
        Assert.Contains(events, e => e is HeroHit hit && hit.MonsterId == imp.Id);
    }

    [Fact]
    public void ABoltStopsAtAWall()
    {
        var floor = new LiveFloor(DungeonMap.Parse(["#########", "#.......#", "#...#...#", "#.......#", "#########"]), new Position(1, 1), new NeverLucky());
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        hero.Position = new Vector(6, 2);
        var imp = floor.AddMonster(new Enemy(9, new Position(2, 2), new EnemyKind("imp", "Imp", ImpStats) { ShotRange = 6 }));
        imp.IsAwake = true;

        var events = Run(floor, 3);

        Assert.DoesNotContain(events, e => e is HeroHit hit && hit.MonsterId == imp.Id);
    }
}
