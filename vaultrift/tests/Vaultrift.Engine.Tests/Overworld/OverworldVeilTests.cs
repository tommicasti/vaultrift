using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.World;

namespace Vaultrift.Engine.Tests.Overworld;

public class OverworldVeilTests
{
    [Theory]
    [InlineData(42UL)]
    [InlineData(7UL)]
    [InlineData(2026UL)]
    public void ASealedVolcanoCannotBeWalkedInto(ulong seed)
    {
        var plan = new WorldPlan(seed);
        var sealedTiles = 0;

        foreach (var coord in ZoneCoord.All())
        {
            var zone = ZoneGenerator.Generate(plan, coord, volcanoSealed: true);

            for (var y = 0; y < OverworldRules.ZoneSize; y++)
            {
                for (var x = 0; x < OverworldRules.ZoneSize; x++)
                {
                    var at = new Position(x, y);
                    var tile = zone.Map.GetTile(at);

                    if (tile == TileType.Veil)
                    {
                        sealedTiles++;
                        Assert.Equal(OverworldBiome.Volcano, zone.BiomeAt(at));
                    }

                    if (zone.BiomeAt(at) == OverworldBiome.Volcano && Tiles.IsWalkable(tile))
                        Assert.True(Surrounded(plan, coord.OriginX + x, coord.OriginY + y), $"zone {coord} tile {at}");
                }
            }
        }

        Assert.True(sealedTiles > 0);
    }

    [Theory]
    [InlineData(42UL)]
    [InlineData(7UL)]
    [InlineData(2026UL)]
    public void TheVeilNeverCutsTheStartFromItsSites(ulong seed)
    {
        var plan = new WorldPlan(seed);
        var start = ZoneGenerator.Generate(plan, ZoneCoord.Start, volcanoSealed: true);
        var reachable = ZoneGenerator.Reachable(start.Map, new Position(OverworldRules.ZoneSize / 2, OverworldRules.ZoneSize / 2)).ToHashSet();

        Assert.All(start.Sites, site => Assert.Contains(site.At, reachable));
    }

    [Fact]
    public void AnOpenVolcanoHasNoVeil()
    {
        var plan = new WorldPlan(42);
        var zone = ZoneGenerator.Generate(plan, plan.Rift);

        Assert.DoesNotContain(zone.Map.ToRows(), row => row.Contains('F'));
    }

    private static bool Surrounded(WorldPlan plan, int worldX, int worldY)
    {
        for (var dy = -1; dy <= 1; dy++)
        {
            for (var dx = -1; dx <= 1; dx++)
            {
                if (OverworldRules.IsInsideWorld(worldX + dx, worldY + dy) && plan.Field.BiomeAt(worldX + dx, worldY + dy) != OverworldBiome.Volcano)
                    return false;
            }
        }

        return true;
    }
}
