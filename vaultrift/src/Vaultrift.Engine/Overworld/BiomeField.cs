namespace Vaultrift.Engine.Overworld;

public readonly record struct BiomeSample(OverworldBiome Primary, OverworldBiome Secondary, double Blend);

public sealed class BiomeField
{
    private const int MixSalt = 7;
    private const int WarpSaltX = 1;
    private const int WarpSaltY = 2;
    private const int JitterSaltX = 3;
    private const int JitterSaltY = 4;
    private const int PickSalt = 5;
    private static readonly int Cells = (OverworldRules.WorldSize + OverworldRules.PatchSize - 1) / OverworldRules.PatchSize;

    private readonly OverworldBiome[,] _patches;

    public BiomeField(ulong seed)
    {
        Seed = seed;
        _patches = new OverworldBiome[Cells, Cells];

        for (var cy = 0; cy < Cells; cy++)
            for (var cx = 0; cx < Cells; cx++)
                _patches[cy, cx] = Choose(cx, cy);

        EnsureEveryBiome();
    }

    public ulong Seed { get; }

    public OverworldBiome PatchBiome(int cellX, int cellY) => _patches[cellY, cellX];

    public (double X, double Y) PatchCentre(int cellX, int cellY) =>
        ((cellX + 0.1 + WorldNoise.Hash(Seed, cellX, cellY, JitterSaltX) * 0.8) * OverworldRules.PatchSize,
         (cellY + 0.1 + WorldNoise.Hash(Seed, cellX, cellY, JitterSaltY) * 0.8) * OverworldRules.PatchSize);

    public BiomeSample Sample(int worldX, int worldY)
    {
        var x = worldX + 0.5 + (WorldNoise.Fractal(Seed, worldX * OverworldRules.WarpScale, worldY * OverworldRules.WarpScale, WarpSaltX) - 0.5) * 2 * OverworldRules.WarpAmplitude;
        var y = worldY + 0.5 + (WorldNoise.Fractal(Seed, worldX * OverworldRules.WarpScale, worldY * OverworldRules.WarpScale, WarpSaltY) - 0.5) * 2 * OverworldRules.WarpAmplitude;
        var cellX = (int)Math.Floor(x / OverworldRules.PatchSize);
        var cellY = (int)Math.Floor(y / OverworldRules.PatchSize);

        var nearest = double.MaxValue;
        var second = double.MaxValue;
        var primary = OverworldBiome.Forest;
        var other = OverworldBiome.Forest;

        for (var oy = -1; oy <= 1; oy++)
        {
            for (var ox = -1; ox <= 1; ox++)
            {
                var cx = cellX + ox;
                var cy = cellY + oy;
                if (cx < 0 || cy < 0 || cx >= Cells || cy >= Cells)
                    continue;

                var (px, py) = PatchCentre(cx, cy);
                var distance = Math.Sqrt((px - x) * (px - x) + (py - y) * (py - y));
                var biome = _patches[cy, cx];

                if (distance < nearest)
                {
                    if (biome != primary)
                    {
                        second = nearest;
                        other = primary;
                    }

                    nearest = distance;
                    primary = biome;
                }
                else if (distance < second && biome != primary)
                {
                    second = distance;
                    other = biome;
                }
            }
        }

        var margin = second - nearest;
        return margin < OverworldRules.BlendWidth && other != primary
            ? new BiomeSample(primary, other, 0.5 * (1 - margin / OverworldRules.BlendWidth))
            : new BiomeSample(primary, primary, 0);
    }

    public OverworldBiome BiomeAt(int worldX, int worldY)
    {
        var sample = Sample(worldX, worldY);
        return sample.Blend > WorldNoise.Hash(Seed, worldX, worldY, MixSalt) ? sample.Secondary : sample.Primary;
    }

    private OverworldBiome Choose(int cellX, int cellY)
    {
        var (px, py) = PatchCentre(cellX, cellY);
        var distance = OverworldRules.DistanceFromCenter(px, py);

        if (distance < OverworldRules.StartClearing)
            return OverworldBiome.Forest;

        var biomes = Enum.GetValues<OverworldBiome>();
        var weights = biomes.Select(biome => OverworldRules.WeightOf(biome, distance)).ToArray();
        var roll = WorldNoise.Hash(Seed, cellX, cellY, PickSalt) * weights.Sum();

        for (var index = 0; index < biomes.Length; index++)
        {
            roll -= weights[index];
            if (roll < 0)
                return biomes[index];
        }

        return biomes[^1];
    }

    private void EnsureEveryBiome()
    {
        foreach (var biome in Enum.GetValues<OverworldBiome>())
        {
            var present = false;
            for (var cy = 0; cy < Cells && !present; cy++)
                for (var cx = 0; cx < Cells && !present; cx++)
                    present = _patches[cy, cx] == biome;

            if (present)
                continue;

            var best = (X: -1, Y: -1, Weight: double.MinValue);
            for (var cy = 0; cy < Cells; cy++)
            {
                for (var cx = 0; cx < Cells; cx++)
                {
                    var (px, py) = PatchCentre(cx, cy);
                    var distance = OverworldRules.DistanceFromCenter(px, py);
                    var weight = OverworldRules.WeightOf(biome, distance);
                    if (distance >= OverworldRules.StartClearing && weight > best.Weight && CountOf(_patches[cy, cx]) > 1)
                        best = (cx, cy, weight);
                }
            }

            _patches[best.Y, best.X] = biome;
        }
    }

    private int CountOf(OverworldBiome biome)
    {
        var count = 0;
        foreach (var patch in _patches)
            if (patch == biome)
                count++;
        return count;
    }
}
