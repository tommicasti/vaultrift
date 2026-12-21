using Vaultrift.Engine.Combat;
using Vaultrift.Engine.Gameplay;

namespace Vaultrift.Engine.Realtime;

public sealed partial class LiveFloor
{
    private bool PlayBossMove(LiveMonster boss, LiveHero target, double distance, List<LiveEvent> events)
    {
        if (!boss.IsEnraged && BossMoveRules.Enrages(boss.Health, boss.MaxHealth))
        {
            boss.IsEnraged = true;
            boss.NextMoveAt = Math.Min(boss.NextMoveAt, Time + BossMoveRules.Recover);
            events.Add(new BossEnraged(boss.Id));
            Rally(boss, events, BossMoveRules.RallyRadius);
        }

        if (boss.PendingMove is { } pending)
        {
            boss.Heading = Vector.Zero;

            if (Time >= boss.MoveLandsAt)
                Land(boss, pending, events);

            return true;
        }

        if (boss.Kind.Moves.Count == 0 || Time < boss.NextMoveAt || boss.WindupEndsAt is not null || distance > BossMoveRules.Sight || !Sees(boss.Position, target.Position))
            return false;

        if (BossMoveRules.Pick(boss.Kind.Moves, boss.MovesMade, distance) is not { } move)
            return false;

        var aim = target.Position - boss.Position;
        var heading = aim.IsZero ? boss.Facing : aim.Normalized();
        var to = move == BossMove.Charge ? ChargeEnd(boss, heading) : target.Position;
        var seconds = BossMoveRules.TelegraphFor(boss.IsEnraged);

        boss.PendingMove = move;
        boss.MovesMade++;
        boss.MoveFrom = boss.Position;
        boss.MoveTo = to;
        boss.MoveLandsAt = Time + seconds;
        boss.Facing = heading;
        boss.Heading = Vector.Zero;
        events.Add(new BossMoveTelegraphed(boss.Id, move, boss.Position.X, boss.Position.Y, to.X, to.Y, BossMoveRules.RadiusOf(move), seconds));
        return true;
    }

    private Vector ChargeEnd(LiveMonster boss, Vector heading)
    {
        var end = boss.Position;

        for (var travelled = 0.0; travelled < BossMoveRules.ChargeLength; travelled += LiveRules.ProjectileStep)
        {
            var next = end + heading * LiveRules.ProjectileStep;

            if (!Map.IsInside(Collision.TileOf(next)) || Collision.HitsWall(Map, next, boss.Radius) || Map.IsWater(Collision.TileOf(next)) || Map.IsLava(Collision.TileOf(next)))
                break;

            end = next;
        }

        return end;
    }

    private void Land(LiveMonster boss, BossMove move, List<LiveEvent> events)
    {
        boss.PendingMove = null;
        boss.NextMoveAt = Time + BossMoveRules.CooldownFor(boss.IsEnraged);
        boss.AttackReadyAt = Time + BossMoveRules.Recover;

        switch (move)
        {
            case BossMove.Slam:
                foreach (var hero in _heroes.Where(hero => hero.IsTargetable && hero.Position.DistanceTo(boss.MoveTo) <= BossMoveRules.SlamRadius + LiveRules.HeroRadius).ToList())
                    Wound(boss, hero, BossMoveRules.SlamPercent, events);
                break;
            case BossMove.Charge:
                foreach (var hero in _heroes.Where(hero => hero.IsTargetable && DistanceToSegment(hero.Position, boss.MoveFrom, boss.MoveTo) <= BossMoveRules.ChargeWidth + LiveRules.HeroRadius).ToList())
                    Wound(boss, hero, BossMoveRules.ChargePercent, events);
                boss.Position = boss.MoveTo;
                boss.IsMoving = true;
                break;
            case BossMove.Volley:
                var aim = boss.MoveTo - boss.Position;
                var heading = aim.IsZero ? boss.Facing : aim.Normalized();
                var half = (BossMoveRules.VolleyBolts - 1) / 2.0;
                for (var bolt = 0; bolt < BossMoveRules.VolleyBolts; bolt++)
                    Loose(boss, heading.Rotated((bolt - half) * BossMoveRules.VolleySpread));
                break;
            default:
                throw new InvalidOperationException($"Unknown boss move {move}.");
        }

        events.Add(new BossMoveLanded(boss.Id, move, boss.MoveTo.X, boss.MoveTo.Y));
    }

    private static double DistanceToSegment(Vector point, Vector from, Vector to)
    {
        var line = to - from;
        var length = line.Length;

        if (length < 1e-6)
            return point.DistanceTo(from);

        var along = Math.Clamp(((point.X - from.X) * line.X + (point.Y - from.Y) * line.Y) / (length * length), 0, 1);
        return point.DistanceTo(from + line * along);
    }

    private bool KeepRange(LiveMonster shooter, LiveHero target, double distance, List<LiveEvent> events)
    {
        if (!shooter.Kind.IsRanged)
            return false;

        if (distance < BossMoveRules.KeepAway)
        {
            var away = shooter.Position - target.Position;
            var heading = Steady(shooter, away.IsZero ? new Vector(1, 0) : away.Normalized());
            MoveMonster(shooter, heading * (LiveRules.MonsterSpeed(shooter.Speed) * LiveRules.TickSeconds));
            shooter.Facing = (target.Position - shooter.Position).IsZero ? shooter.Facing : (target.Position - shooter.Position).Normalized();
            return true;
        }

        if (distance > shooter.Kind.ShotRange || !Sees(shooter.Position, target.Position))
            return false;

        shooter.Heading = Vector.Zero;

        if (Time >= shooter.AttackReadyAt)
        {
            shooter.WindupEndsAt = Time + LiveRules.MonsterWindupSeconds;
            events.Add(new MonsterWindup(shooter.Id, target.Id));
        }

        return true;
    }

    private void Shoot(LiveMonster shooter, LiveHero target)
    {
        shooter.WindupEndsAt = null;
        shooter.AttackReadyAt = Time + LiveRules.MonsterAttackSeconds(shooter.Speed);
        var aim = target.Position - shooter.Position;
        Loose(shooter, aim.IsZero ? shooter.Facing : aim.Normalized());
    }

    private void Loose(LiveMonster shooter, Vector heading) =>
        _projectiles.Add(new LiveProjectile(_nextProjectileId++, shooter.Id, ProjectileKind.Bolt, shooter.Position + heading * shooter.Radius, heading, BossMoveRules.BoltSpeed, BossMoveRules.BoltRange)
        {
            Shooter = shooter
        });

    private bool MoveBolt(LiveProjectile bolt, List<LiveEvent> events)
    {
        var travel = bolt.Speed * LiveRules.TickSeconds;
        var steps = (int)Math.Ceiling(travel / LiveRules.ProjectileStep);

        for (var step = 0; step < steps; step++)
        {
            var advance = Math.Min(LiveRules.ProjectileStep, bolt.RangeLeft);
            var next = bolt.Position + bolt.Direction * advance;
            bolt.RangeLeft -= advance;

            if (Collision.HitsWall(Map, next, LiveRules.ProjectileRadius))
                return true;

            bolt.Position = next;

            if (_heroes.FirstOrDefault(hero => hero.IsTargetable && hero.Position.DistanceTo(next) <= LiveRules.HeroRadius + LiveRules.ProjectileRadius) is { } victim)
            {
                Wound(bolt.Shooter!, victim, 100, events);
                return true;
            }

            if (bolt.RangeLeft <= 0)
                return true;
        }

        return false;
    }

    private void Wound(LiveMonster monster, LiveHero hero, int percent, List<LiveEvent> events)
    {
        if (hero.IsDead || Time < hero.ShieldedUntil)
            return;

        var rolled = Empower(_damage.Calculate(monster.Stats, hero.Stats));
        var result = Bulwark(hero, Ward(monster, hero, rolled.Missed ? rolled : rolled with { Damage = Math.Max(DamageCalculator.MinimumDamage, rolled.Damage * percent / 100) }));

        if (!result.Missed)
            hero.TakeDamage(result.Damage);

        events.Add(new HeroHit(monster.Id, hero.Id, result, hero.Health));
        SwearRevenge(hero, result);

        if (hero.IsDead)
            Fall(hero, events);
    }
}
