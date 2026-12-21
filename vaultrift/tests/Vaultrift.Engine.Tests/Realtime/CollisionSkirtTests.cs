using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;

namespace Vaultrift.Engine.Tests.Realtime;

public sealed class CollisionSkirtTests
{
    private static DungeonMap Glade()
    {
        var map = DungeonMap.Parse(
        [
            "#########",
            "#.......#",
            "#.......#",
            "#...o...#",
            "#.......#",
            "#.......#",
            "#########"
        ]);
        map.RoundObstacles = true;
        return map;
    }

    [Theory]
    [InlineData(3.0)]
    [InlineData(2.9)]
    [InlineData(3.15)]
    public void AHeroWalkingIntoATrunkSlidesAroundIt(double row)
    {
        var map = Glade();
        var position = new Vector(1.5, row);

        for (var tick = 0; tick < 40; tick++)
            position = Collision.Slide(map, position, new Vector(0.19, 0), LiveRules.HeroRadius, roundsCorners: true);

        Assert.True(position.X > 6, $"The hero stopped at {position.X:0.00},{position.Y:0.00}.");
    }

    [Fact]
    public void InADungeonATrunkStillBlocks()
    {
        var map = Glade();
        map.RoundObstacles = false;
        var position = new Vector(1.5, 3);

        for (var tick = 0; tick < 40; tick++)
            position = Collision.Slide(map, position, new Vector(0.19, 0), LiveRules.HeroRadius, roundsCorners: true);

        Assert.True(position.X < 4);
    }
}
