using Vaultrift.Engine.Combat;
using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Randomness;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.Tests.Fakes;
using Vaultrift.Engine.Tests.Support;
using Vaultrift.Engine.World;

namespace Vaultrift.Engine.Tests.Gameplay;

public class AttackSpeedTests
{
    private const double Succeeds = 0.01;

    private static readonly DungeonMap Hall = DungeonMap.Parse(
    [
        "##########",
        "#........#",
        "#........#",
        "##########"
    ]);

    private static GearDefinition Necklace(int speed, params StatModifier[] extra) =>
        new($"test-neck-{speed}", "Test Necklace", Rarity.Rare, EquipmentKind.Necklace,
            [new StatModifier(StatType.AttackSpeed, speed), .. extra]);

    private static GearDefinition SpeedRing(int speed) =>
        new($"test-speed-ring-{speed}", "Test Speed Ring", Rarity.Rare, EquipmentKind.Ring,
            [new StatModifier(StatType.AttackSpeed, speed)]);

    private static Player NewPlayer(params GearDefinition[] gear)
    {
        var player = new Player(new Position(1, 1), new Stats(maxHealth: 30, attack: 5, defense: 0, critical: 0)) { Facing = Direction.Right };

        foreach (var item in gear)
            player.Give(new ItemInstance(item));

        return player;
    }

    private static Game NewGame(Player player, Enemy[] enemies, params double[] firstRolls) =>
        new(Hall, player, enemies, new FixedRandom(Dice.Then(firstRolls)));

    private static Enemy Dummy(int health = 50) =>
        new(1, new Position(2, 1), new Stats(maxHealth: health, attack: 1, defense: 0));

    private sealed class NeverLucky : IRandom
    {
        public double NextDouble() => 0.99;
    }

    [Fact]
    public void Necklaces_GoInTheNeckSlot()
    {
        var player = NewPlayer(Necklace(7));

        Assert.True(player.Equipment.ContainsKey(EquipmentSlot.Neck));
        Assert.Equal(7, player.AttackSpeed);
    }

    [Fact]
    public void AttackSpeed_AddsUpAcrossGearAndIsCapped()
    {
        Assert.Equal(17, NewPlayer(Necklace(10), SpeedRing(7)).AttackSpeed);
        Assert.Equal(Player.MaxAttackSpeed, NewPlayer(Necklace(30), SpeedRing(20)).AttackSpeed);
    }

    [Fact]
    public void AttackSpeed_LeavesTheCombatStatsAlone()
    {
        var plain = NewPlayer().CombatStats;
        var quick = NewPlayer(Necklace(12)).CombatStats;

        Assert.Equal(plain, quick);
    }

    [Fact]
    public void Cooldowns_ShrinkWithAttackSpeed()
    {
        Assert.Equal(0.47, AttackProfile.Strike.CooldownFor(Speed.Normal), 3);
        Assert.Equal(0.47 * 0.9, AttackProfile.Strike.CooldownFor(Speed.Normal, 10), 3);
        Assert.Equal(0.47 * 0.65, AttackProfile.Strike.CooldownFor(Speed.Normal, 80), 3);
        Assert.Equal(0.36 * AttackProfile.FastCooldownFactor * 0.88, AttackProfile.Stab.CooldownFor(Speed.Fast, 12), 3);
    }

    [Fact]
    public void Weapons_KeepTheirPace()
    {
        Assert.True(AttackProfile.Stab.CooldownSeconds < AttackProfile.Strike.CooldownSeconds);
        Assert.True(AttackProfile.Strike.CooldownSeconds < AttackProfile.Thrust.CooldownSeconds);
        Assert.True(AttackProfile.Thrust.CooldownSeconds < AttackProfile.Sweep.CooldownSeconds);
        Assert.True(AttackProfile.Sweep.CooldownSeconds < AttackProfile.Cast.CooldownSeconds);
    }

    [Fact]
    public void LiveHeroes_SwingAgainSoonerWithANecklace()
    {
        var player = NewPlayer(Necklace(10));
        var floor = new LiveFloor(Hall, new Position(1, 1), new NeverLucky());
        var hero = floor.AddHero(1, player);

        floor.SetInput(1, HeroInput.Of(0, 0, true, 1, 0));
        floor.Step();

        Assert.Equal(floor.Time + 0.47 * 0.9, hero.AttackReadyAt, 3);
    }

    [Fact]
    public void InTurns_AttackSpeedCanStrikeTwice()
    {
        var player = NewPlayer(Necklace(10));
        player.Give(new ItemInstance(TestItems.Sword));
        var game = NewGame(player, [Dummy()], Enumerable.Repeat(Succeeds, 8).ToArray());

        var result = game.Attack();

        Assert.Single(result.Events.OfType<PlayerStruckTwice>());
        Assert.Equal(2, result.Events.OfType<PlayerAttackedEnemy>().Count());
    }

    [Fact]
    public void InTurns_AFailedRollStrikesOnce()
    {
        var player = NewPlayer(Necklace(10));
        player.Give(new ItemInstance(TestItems.Sword));
        var game = NewGame(player, [Dummy()]);

        var result = game.Attack();

        Assert.Empty(result.Events.OfType<PlayerStruckTwice>());
        Assert.Single(result.Events.OfType<PlayerAttackedEnemy>());
    }

    [Fact]
    public void InTurns_AFallenFoeIsNotStruckAgain()
    {
        var player = NewPlayer(Necklace(30));
        player.Give(new ItemInstance(TestItems.Sword));
        var game = NewGame(player, [Dummy(health: 1)], Enumerable.Repeat(Succeeds, 8).ToArray());

        var result = game.Attack();

        Assert.Empty(result.Events.OfType<PlayerStruckTwice>());
        Assert.Empty(result.Events.OfType<PlayerAttackedNothing>());
    }

    [Fact]
    public void InTurns_WithoutAttackSpeedThereIsNoSecondStrike()
    {
        var player = NewPlayer();
        player.Give(new ItemInstance(TestItems.Sword));
        var game = NewGame(player, [Dummy()], Enumerable.Repeat(Succeeds, 8).ToArray());

        var result = game.Attack();

        Assert.Empty(result.Events.OfType<PlayerStruckTwice>());
    }
}
