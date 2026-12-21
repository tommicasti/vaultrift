namespace Vaultrift.Engine.Overworld;

public static class OverworldClock
{
    public const int DaySeconds = 960;
    public const int NightSeconds = 480;
    public const int CycleSeconds = DaySeconds + NightSeconds;
    public const int DayVision = 22;
    public const int NightVision = 4;
    public const double NightMight = 1.25;

    public static int TimeOfDay(long seconds) => (int)(Math.Max(0, seconds) % CycleSeconds);

    public static bool IsNight(long seconds) => TimeOfDay(seconds) >= DaySeconds;

    public static double MightAt(long seconds) => IsNight(seconds) ? NightMight : 1;

    public static int Vision(bool night, int light) => night ? Math.Max(NightVision, light) : Math.Max(DayVision, light);
}
