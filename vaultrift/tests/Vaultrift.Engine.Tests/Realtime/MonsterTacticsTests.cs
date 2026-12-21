using Vaultrift.Engine.Realtime;

namespace Vaultrift.Engine.Tests.Realtime;

public sealed class MonsterTacticsTests
{
    private static TacticFacts Facts(double health = 1, int allies = 0, int sleepers = 0, double distance = 3, bool boss = false, bool ready = true, MonsterTactic current = MonsterTactic.Press) =>
        new(health, allies, sleepers, distance, 1.1, boss, ready, current);

    [Fact]
    public void ALoneHealthyMonsterPresses() =>
        Assert.Equal(MonsterTactic.Press, MonsterTactics.Choose(Facts()));

    [Fact]
    public void ASecondAttackerGoesAroundInsteadOfQueuing() =>
        Assert.Equal(MonsterTactic.Flank, MonsterTactics.Choose(Facts(allies: 1, distance: 4)));

    [Fact]
    public void AnAttackerAlreadyAtArmsLengthKeepsHitting() =>
        Assert.Equal(MonsterTactic.Press, MonsterTactics.Choose(Facts(allies: 1, distance: 1)));

    [Fact]
    public void ABadlyWoundedMonsterFallsBackAndMoreSoWithFriendsToCall()
    {
        Assert.Equal(MonsterTactic.Retreat, MonsterTactics.Choose(Facts(health: 0.15, sleepers: 2)));
        Assert.True(MonsterTactics.Score(MonsterTactic.Retreat, Facts(health: 0.15, sleepers: 2)) > MonsterTactics.Score(MonsterTactic.Retreat, Facts(health: 0.15)));
        Assert.Equal(MonsterTactic.Press, MonsterTactics.Choose(Facts(health: 0.6, sleepers: 2)));
    }

    [Fact]
    public void BossesNeverRunAndACooldownVetoesARetreat()
    {
        Assert.Equal(0, MonsterTactics.Score(MonsterTactic.Retreat, Facts(health: 0.1, sleepers: 3, boss: true)));
        Assert.Equal(0, MonsterTactics.Score(MonsterTactic.Retreat, Facts(health: 0.1, sleepers: 3, ready: false)));
        Assert.Equal(MonsterTactic.Press, MonsterTactics.Choose(Facts(health: 0.1, sleepers: 3, ready: false)));
    }

    [Fact]
    public void InertiaKeepsAChoiceNearTheEdgeFromFlipFlopping()
    {
        var (near, far) = (1.1, 2.6);
        for (var step = 0; step < 40; step++)
        {
            var middle = (near + far) / 2;
            var gap = MonsterTactics.Score(MonsterTactic.Flank, Facts(allies: 1, distance: middle)) - MonsterTactics.Score(MonsterTactic.Press, Facts(allies: 1, distance: middle));
            (near, far) = gap < 0 ? (middle, far) : (near, middle);
        }

        var facts = Facts(allies: 1, distance: (near + far) / 2);
        var press = MonsterTactics.Score(MonsterTactic.Press, facts);
        var flank = MonsterTactics.Score(MonsterTactic.Flank, facts);
        Assert.InRange(Math.Abs(press - flank), 0, MonsterTactics.Inertia);
        Assert.Equal(MonsterTactic.Press, MonsterTactics.Choose(facts with { Current = MonsterTactic.Press }));
        Assert.Equal(MonsterTactic.Flank, MonsterTactics.Choose(facts with { Current = MonsterTactic.Flank }));
    }

    [Fact]
    public void CurvesStayBetweenZeroAndOneAndZeroStillVetoes()
    {
        Assert.Equal(0, MonsterTactics.Compensate(0, 4));
        Assert.True(MonsterTactics.Compensate(0.8 * 0.8 * 0.8 * 0.8 * 0.8, 5) > 0.8 * 0.8 * 0.8 * 0.8 * 0.8);
        Assert.InRange(MonsterTactics.Compensate(1, 5), 1, 1);
        Assert.Equal(0, MonsterTactics.InverseLerp01(-5, 0, 10));
        Assert.Equal(1, MonsterTactics.InverseLerp01(50, 0, 10));
        Assert.Equal(0.5, MonsterTactics.Sigmoid(0.3, 10, 0.3), 6);
    }
}
