using Vaultrift.Engine.Combat;
using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Randomness;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;

namespace Vaultrift.Engine.Tests.Overworld;

public class OverworldNightTests
{
    private static readonly string[] Room =
    [
        "###########",
        "#.........#",
        "#.........#",
        "#.........#",
        "###########"
    ];

    private static readonly EnemyKind Rat = new("rat", "Rat", new Stats(maxHealth: 20, attack: 8, defense: 0, critical: 0));

    private static readonly Stats HeroStats = new(maxHealth: 200, attack: 3, defense: 0, critical: 0);

    private sealed class NeverLucky : IRandom
    {
        public double NextDouble() => 0.99;
    }

    private static LiveFloor Floor() => new(DungeonMap.Parse(Room), new Position(5, 2), new NeverLucky());

    [Fact]
    public void TheDayComesBeforeTheNight()
    {
        Assert.False(OverworldClock.IsNight(0));
        Assert.False(OverworldClock.IsNight(OverworldClock.DaySeconds - 1));
        Assert.True(OverworldClock.IsNight(OverworldClock.DaySeconds));
        Assert.False(OverworldClock.IsNight(OverworldClock.CycleSeconds));
    }

    [Fact]
    public void AtNightOnlyALanternPushesTheDarkBack()
    {
        Assert.Equal(OverworldClock.DayVision, OverworldClock.Vision(false, 0));
        Assert.Equal(OverworldClock.NightVision, OverworldClock.Vision(true, 0));
        Assert.Equal(6, OverworldClock.Vision(true, 6));
        Assert.Equal(OverworldClock.DayVision, OverworldClock.Vision(false, 6));
    }

    [Fact]
    public void MightMakesMonstersTougher()
    {
        var floor = Floor();
        var rat = floor.AddMonster(new Enemy(10, new Position(8, 1), Rat));
        floor.AddHero(1, "Casti", "knight", HeroStats);

        floor.SetMight(OverworldClock.NightMight);

        Assert.Equal((int)Math.Round(20 * OverworldClock.NightMight), rat.MaxHealth);
    }

    [Fact]
    public void MightMakesMonstersHitHarder()
    {
        var calm = Struck(1);
        var night = Struck(OverworldClock.NightMight);

        Assert.True(night > calm);
    }

    [Fact]
    public void APlacedHeroStandsWhereItWasPut()
    {
        var floor = Floor();
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);

        Assert.True(floor.Place(1, new Vector(8, 3)));
        Assert.Equal(new Vector(8, 3), hero.Position);
        Assert.False(floor.Place(2, new Vector(8, 3)));
    }

    private static int Struck(double might)
    {
        var floor = Floor();
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        floor.AddMonster(new Enemy(10, new Position(6, 2), Rat));
        floor.SetMight(might);

        for (var tick = 0; tick < LiveRules.TicksPerSecond * 4 && hero.Health == hero.MaxHealth; tick++)
            floor.Step();

        return hero.MaxHealth - hero.Health;
    }

    [Fact]
    public void WoodlandStrideRunsFaster()
    {
        var calm = Walked(HeroBoon.None);
        var swift = Walked(HeroBoon.Swift);

        Assert.True(swift > calm * 1.2);
    }

    [Fact]
    public void ABannerShieldsAlliesNearby()
    {
        var plain = Struck(1);
        var floor = Floor();
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        floor.AddHero(2, "Elisa", "knight", HeroStats);
        floor.SetBoons(2, HeroBoon.Banner);
        floor.AddMonster(new Enemy(10, new Position(6, 2), Rat));

        for (var tick = 0; tick < LiveRules.TicksPerSecond * 4 && hero.Health == hero.MaxHealth; tick++)
            floor.Step();

        Assert.True(hero.MaxHealth - hero.Health < plain);
    }

    private static double Walked(HeroBoon boons)
    {
        var floor = new LiveFloor(DungeonMap.Parse(["##############################", "#............................#", "##############################"]), new Position(1, 1), new NeverLucky());
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        floor.SetBoons(1, boons);
        floor.SetInput(1, HeroInput.Of(1, 0, false));

        for (var tick = 0; tick < 10; tick++)
            floor.Step();

        return hero.Position.X - 1;
    }

    [Fact]
    public void DoorsLetHeroesThroughButNotMonsters()
    {
        var map = DungeonMap.Parse(["#######", "#..D..#", "#######"]);

        Assert.True(map.IsWalkable(new Position(3, 1)));
        Assert.True(map.IsDoor(new Position(3, 1)));

        var floor = new LiveFloor(map, new Position(1, 1), new NeverLucky());
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        var rat = floor.AddMonster(new Enemy(10, new Position(5, 1), Rat));
        floor.SetInput(1, HeroInput.Of(1, 0, false));

        for (var tick = 0; tick < 20; tick++)
            floor.Step();

        Assert.True(hero.Position.X > 2.5);
        Assert.True(rat.Position.X > 3.4);
    }

    [Fact]
    public void BuiltWallsStopEveryone()
    {
        var map = DungeonMap.Parse(["#####", "#.B.#", "#####"]);

        Assert.False(map.IsWalkable(new Position(2, 1)));
        Assert.Equal('B', DungeonMap.SymbolOf(TileType.Structure));
    }

    [Fact]
    public void TheColdSlowsYouDown()
    {
        Assert.True(Walked(HeroBoon.Chilled) < Walked(HeroBoon.None) * 0.9);
    }

    [Fact]
    public void TimidAnimalsRunFromHeroesAndNeverBite()
    {
        var floor = new LiveFloor(DungeonMap.Parse(["##############", "#............#", "##############"]), new Position(3, 1), new NeverLucky());
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        var deer = new EnemyKind("deer", "Deer", new Stats(maxHealth: 8, attack: 5, defense: 0)) { IsTimid = true };
        var animal = floor.AddMonster(new Enemy(10, new Position(5, 1), deer));
        var health = hero.Player.Health;

        for (var tick = 0; tick < 40; tick++)
            floor.Step();

        Assert.True(animal.Position.X > 6);
        Assert.Equal(health, hero.Player.Health);
    }

    [Fact]
    public void DeepWaterMeansSwimmingSlowlyWithoutSwinging()
    {
        var map = DungeonMap.Parse(["#########", "#~~~~~~~#", "#~~~~~~~#", "#~~~~~~~#", "#########"]);
        var floor = new LiveFloor(map, new Position(4, 2), new NeverLucky()) { SlowInWater = true };
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        var shore = new LiveFloor(map, new Position(4, 2), new NeverLucky());
        var walker = shore.AddHero(1, "Casti", "knight", HeroStats);

        Assert.True(map.IsDeepWater(new Position(4, 2)));
        Assert.False(map.IsDeepWater(new Position(1, 1)));
        Assert.True(floor.IsSwimming(hero));
        Assert.False(shore.IsSwimming(walker));
    }

    [Fact]
    public void WadingThroughALakeIsSlowerOnlyOutdoors()
    {
        double Waded(bool outdoors)
        {
            var floor = new LiveFloor(DungeonMap.Parse(["##########", "#~~~~~~~~#", "##########"]), new Position(1, 1), new NeverLucky()) { SlowInWater = outdoors };
            var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
            floor.SetInput(1, HeroInput.Of(1, 0, false));
            for (var tick = 0; tick < 10; tick++)
                floor.Step();
            return hero.Position.X;
        }

        Assert.True(Waded(true) - 1 < (Waded(false) - 1) * 0.8);
    }

    [Fact]
    public void AWellFedHeroHealsSlowly()
    {
        var hungry = Healed(HeroBoon.None);
        var fed = Healed(HeroBoon.WellFed);

        Assert.True(fed - hungry >= 3 * (int)Math.Ceiling(HeroStats.MaxHealth * LiveRules.WellFedRegen));
    }

    [Fact]
    public void AimingTurnsTheHeroAndTellsEveryone()
    {
        var floor = Floor();
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        floor.Step();
        var before = hero.Version;

        floor.SetInput(1, HeroInput.Of(0, 0, false, 1, 0));
        floor.Step();

        Assert.Equal(1, hero.Facing.X, 3);
        Assert.True(hero.Version > before);
    }

    [Fact]
    public void AHungryHeroDoesNotHealAndAStarvingOneWastesToAFloor()
    {
        Assert.True(Healed(HeroBoon.Hungry) <= 0);

        var floor = Floor();
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        floor.SetBoons(1, HeroBoon.Starving);

        for (var tick = 0; tick < LiveRules.TicksPerSecond * 120; tick++)
            floor.Step();

        Assert.Equal((int)Math.Ceiling(hero.MaxHealth * LiveRules.StarvingFloor), hero.Health);
    }

    private static int Healed(HeroBoon boons)
    {
        var floor = Floor();
        var hero = floor.AddHero(1, "Casti", "knight", HeroStats);
        floor.SetBoons(1, boons);
        hero.Player.TakeDamage(100);
        var before = hero.Health;

        for (var tick = 0; tick < LiveRules.TicksPerSecond * 3; tick++)
            floor.Step();

        return hero.Health - before;
    }
}
