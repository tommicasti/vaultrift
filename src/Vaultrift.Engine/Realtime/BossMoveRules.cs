using Vaultrift.Engine.Gameplay;

namespace Vaultrift.Engine.Realtime;

public static class BossMoveRules
{
    public const double Cooldown = 6;
    public const double EnragedCooldown = 4;
    public const double Telegraph = 1.1;
    public const double EnragedTelegraph = 0.8;
    public const double Sight = 9;
    public const double SlamReach = 3.5;
    public const double SlamRadius = 2.4;
    public const int SlamPercent = 150;
    public const double ChargeLength = 7;
    public const double ChargeWidth = 0.9;
    public const int ChargePercent = 130;
    public const int VolleyBolts = 5;
    public const double VolleySpread = 0.32;
    public const double EnrageShare = 0.5;
    public const double RallyRadius = 10;
    public const double Recover = 0.6;
    public const double BoltSpeed = 9;
    public const double BoltRange = 10;
    public const double KeepAway = 3;

    public static double CooldownFor(bool enraged) => enraged ? EnragedCooldown : Cooldown;

    public static double TelegraphFor(bool enraged) => enraged ? EnragedTelegraph : Telegraph;

    public static bool Enrages(int health, int maxHealth) => maxHealth > 0 && health > 0 && health <= maxHealth * EnrageShare;

    public static BossMove? Pick(IReadOnlyList<BossMove> moves, int made, double distance)
    {
        ArgumentNullException.ThrowIfNull(moves);

        if (moves.Count == 0)
            return null;

        for (var offset = 0; offset < moves.Count; offset++)
        {
            var move = moves[(made + offset) % moves.Count];

            if (move != BossMove.Slam || distance <= SlamReach)
                return move;
        }

        return null;
    }

    public static double RadiusOf(BossMove move) => move switch { BossMove.Slam => SlamRadius, BossMove.Charge => ChargeWidth, _ => 0 };
}
