namespace Vaultrift.Engine.Realtime;

public enum MonsterTactic
{
    Press,
    Flank,
    Retreat
}

public readonly record struct TacticFacts(double Health, int AlliesOnTarget, int SleepersNearby, double Distance, double Reach, bool IsBoss, bool RetreatReady, MonsterTactic Current);

public static class MonsterTactics
{
    public const double DecisionSeconds = 0.2;
    public const double Inertia = 0.05;
    public const double RetreatSeconds = 3;
    public const double RetreatCooldownSeconds = 12;
    public const double CallRadius = 7;
    public const double SearchSeconds = 3;

    public static double InverseLerp01(double value, double from, double to) =>
        from == to ? (value >= to ? 1 : 0) : Math.Clamp((value - from) / (to - from), 0, 1);

    public static double Sigmoid(double value, double steepness, double middle) =>
        1 / (1 + Math.Exp(-steepness * (value - middle)));

    public static double Compensate(double product, int count)
    {
        if (product <= 0 || count <= 1)
            return Math.Clamp(product, 0, 1);

        var makeUp = (1 - product) * (1 - 1.0 / count);
        return Math.Clamp(product + makeUp * product, 0, 1);
    }

    public static double Score(MonsterTactic tactic, TacticFacts facts)
    {
        var healthy = Sigmoid(facts.Health, 10, 0.3);

        return tactic switch
        {
            MonsterTactic.Press => Compensate(0.55 * healthy, 2),
            MonsterTactic.Flank => facts.AlliesOnTarget == 0
                ? 0
                : Compensate(0.75 * healthy * InverseLerp01(facts.Distance, facts.Reach, facts.Reach + 1.5), 3),
            MonsterTactic.Retreat => facts.IsBoss || !facts.RetreatReady
                ? 0
                : Compensate(Sigmoid(1 - facts.Health, 14, 0.7) * (0.6 + 0.4 * Math.Min(1, (facts.SleepersNearby + facts.AlliesOnTarget) / 2.0)), 2),
            _ => 0
        };
    }

    public static MonsterTactic Choose(TacticFacts facts)
    {
        var best = MonsterTactic.Press;
        var bestScore = double.NegativeInfinity;

        foreach (var tactic in Enum.GetValues<MonsterTactic>())
        {
            var score = Score(tactic, facts);

            if (score > 0 && tactic == facts.Current)
                score += Inertia;

            if (score > bestScore)
            {
                best = tactic;
                bestScore = score;
            }
        }

        return bestScore > 0 ? best : MonsterTactic.Press;
    }
}
