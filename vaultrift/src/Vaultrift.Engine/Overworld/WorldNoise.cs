namespace Vaultrift.Engine.Overworld;

public static class WorldNoise
{
    private const double Unit = 1.0 / (1UL << 53);

    public static double Hash(ulong seed, int x, int y, int salt = 0)
    {
        unchecked
        {
            var z = seed ^ ((ulong)(uint)x * 0x9E3779B97F4A7C15) ^ ((ulong)(uint)y * 0xC2B2AE3D27D4EB4F) ^ ((ulong)(uint)salt * 0x165667B19E3779F9);
            z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9;
            z = (z ^ (z >> 27)) * 0x94D049BB133111EB;
            z ^= z >> 31;
            return (z >> 11) * Unit;
        }
    }

    public static double Value(ulong seed, double x, double y, int salt = 0)
    {
        var x0 = (int)Math.Floor(x);
        var y0 = (int)Math.Floor(y);
        var tx = Smooth(x - x0);
        var ty = Smooth(y - y0);

        var top = Lerp(Hash(seed, x0, y0, salt), Hash(seed, x0 + 1, y0, salt), tx);
        var bottom = Lerp(Hash(seed, x0, y0 + 1, salt), Hash(seed, x0 + 1, y0 + 1, salt), tx);

        return Lerp(top, bottom, ty);
    }

    public static double Fractal(ulong seed, double x, double y, int salt = 0, int octaves = 3)
    {
        var total = 0.0;
        var weight = 0.0;
        var amplitude = 1.0;
        var frequency = 1.0;

        for (var octave = 0; octave < octaves; octave++)
        {
            total += Value(seed, x * frequency, y * frequency, salt + octave * 101) * amplitude;
            weight += amplitude;
            amplitude *= 0.5;
            frequency *= 2;
        }

        return total / weight;
    }

    private static double Smooth(double t) => t * t * (3 - 2 * t);

    private static double Lerp(double a, double b, double t) => a + (b - a) * t;
}
