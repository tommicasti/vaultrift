namespace Vaultrift.Api.Turns;

public sealed class TurnSweeper(TurnRegistry turns, TimeProvider time, ILogger<TurnSweeper> logger) : BackgroundService
{
    public static readonly TimeSpan Interval = TimeSpan.FromMinutes(1);

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        try
        {
            turns.CloseAll();
        }
        catch (Exception error)
        {
            logger.LogError(error, "Could not save the turn-based worlds while stopping.");
        }

        await base.StopAsync(cancellationToken);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval, time);

        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                turns.Sweep();
            }
            catch (Exception error)
            {
                logger.LogError(error, "Could not close the idle turn-based worlds.");
            }
        }
    }
}
