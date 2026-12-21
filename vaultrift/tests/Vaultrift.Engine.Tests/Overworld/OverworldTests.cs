using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.World;

namespace Vaultrift.Engine.Tests.Overworld;

public class OverworldTests
{
    private static readonly WorldPlan Plan = new(42);

    [Fact]
    public void TheSameSeed_BuildsTheSameZone()
    {
        var first = ZoneGenerator.Generate(new WorldPlan(7), new ZoneCoord(3, 5));
        var second = ZoneGenerator.Generate(new WorldPlan(7), new ZoneCoord(3, 5));

        Assert.Equal(first.Map.ToRows(), second.Map.ToRows());
        Assert.Equal(first.Camps, second.Camps);
    }

    [Fact]
    public void AnotherSeed_BuildsAnotherWorld()
    {
        var first = ZoneGenerator.Generate(new WorldPlan(7), new ZoneCoord(3, 5));
        var second = ZoneGenerator.Generate(new WorldPlan(8), new ZoneCoord(3, 5));

        Assert.NotEqual(first.Map.ToRows(), second.Map.ToRows());
    }

    [Fact]
    public void TheStartingClearingIsAlwaysForest()
    {
        foreach (var seed in new ulong[] { 1, 42, 2026 })
        {
            var field = new BiomeField(seed);
            for (var angle = 0; angle < 360; angle += 30)
            {
                var x = (int)(OverworldRules.Center + Math.Cos(angle * Math.PI / 180) * 25);
                var y = (int)(OverworldRules.Center + Math.Sin(angle * Math.PI / 180) * 25);
                Assert.Equal(OverworldBiome.Forest, field.BiomeAt(x, y));
            }
        }
    }

    [Fact]
    public void BiomesComeInPatches_AndEveryBiomeIsSomewhere()
    {
        var counts = new Dictionary<OverworldBiome, int>();
        for (var y = 2; y < OverworldRules.WorldSize; y += 5)
            for (var x = 2; x < OverworldRules.WorldSize; x += 5)
            {
                var biome = Plan.Field.Sample(x, y).Primary;
                counts[biome] = counts.GetValueOrDefault(biome) + 1;
            }

        Assert.All(Enum.GetValues<OverworldBiome>(), biome => Assert.True(counts.GetValueOrDefault(biome) > 0, $"{biome} is missing"));
    }

    [Fact]
    public void HarderBiomesGrowCommonFurtherOut()
    {
        double near = 0, nearHard = 0, far = 0, farHard = 0;

        for (ulong seed = 1; seed <= 10; seed++)
        {
            var field = new BiomeField(seed);
            for (var y = 2; y < OverworldRules.WorldSize; y += 9)
                for (var x = 2; x < OverworldRules.WorldSize; x += 9)
                {
                    var distance = OverworldRules.DistanceFromCenter(x, y);
                    var hard = field.Sample(x, y).Primary is OverworldBiome.Desert or OverworldBiome.Volcano;
                    if (distance < 150) { near++; if (hard) nearHard++; }
                    if (distance > 270) { far++; if (hard) farHard++; }
                }
        }

        Assert.True(farHard / far > 4 * (nearHard / near));
    }

    [Fact]
    public void TheVolcanoCanShowUpEarly()
    {
        var early = 0;
        var patches = (int)Math.Ceiling((double)OverworldRules.WorldSize / OverworldRules.PatchSize);

        for (ulong seed = 1; seed <= 20; seed++)
        {
            var field = new BiomeField(seed);
            for (var cy = 0; cy < patches; cy++)
                for (var cx = 0; cx < patches; cx++)
                {
                    var (px, py) = field.PatchCentre(cx, cy);
                    if (field.PatchBiome(cx, cy) == OverworldBiome.Volcano && OverworldRules.DistanceFromCenter(px, py) < OverworldRules.MaxDistance / 2)
                        early++;
                }
        }

        Assert.True(early > 0);
    }

    [Fact]
    public void MonsterLevelsFollowTheBiome_AndRiseWithDistance()
    {
        Assert.Equal(1, OverworldRules.LevelAt(OverworldBiome.Forest, 0));
        Assert.Equal(45, OverworldRules.LevelAt(OverworldBiome.Volcano, OverworldRules.MaxDistance));
        Assert.InRange(OverworldRules.LevelAt(OverworldBiome.Volcano, 100), 38, 41);
        Assert.True(OverworldRules.LevelAt(OverworldBiome.Swamp, 300) > OverworldRules.LevelAt(OverworldBiome.Swamp, 100));
        Assert.True(Plan.LevelOf(ZoneCoord.Start) <= 2);
    }

    [Fact]
    public void BordersBlendTheTwoBiomes_TileByTile()
    {
        var mixed = 0;

        for (var y = 0; y < OverworldRules.WorldSize; y += 3)
            for (var x = 0; x < OverworldRules.WorldSize; x += 3)
            {
                var sample = Plan.Field.Sample(x, y);
                if (sample.Blend > 0)
                {
                    Assert.InRange(sample.Blend, 0, 0.5);
                    Assert.NotEqual(sample.Primary, sample.Secondary);
                    mixed++;
                }
            }

        Assert.True(mixed >= 200);
    }

    [Fact]
    public void EveryBiomeHasAnAltarAndADungeon_AndTheVolcanoTheRift()
    {
        foreach (var biome in Enum.GetValues<OverworldBiome>().Where(biome => biome != OverworldBiome.Volcano))
        {
            var altarZone = ZoneGenerator.Generate(Plan, Plan.Altars[biome]);
            var altar = Assert.Single(altarZone.Sites, site => site.Kind == ZoneSiteKind.Altar);
            Assert.Equal(biome, altar.Biome);
            Assert.Equal(biome, altarZone.BiomeAt(altar.At));

            var dungeonZone = ZoneGenerator.Generate(Plan, Plan.Dungeons[biome]);
            Assert.Equal(biome, dungeonZone.BiomeAt(Assert.Single(dungeonZone.Sites, site => site.Kind == ZoneSiteKind.Dungeon).At));
        }

        var riftZone = ZoneGenerator.Generate(Plan, Plan.Rift);
        Assert.Equal(OverworldBiome.Volcano, riftZone.BiomeAt(Assert.Single(riftZone.Sites, site => site.Kind == ZoneSiteKind.Rift).At));
    }

    [Fact]
    public void AVillageWaitsNextToTheStart()
    {
        Assert.InRange(Plan.Villages.Count, 4, 5);
        Assert.Equal(1, Plan.Villages[0].ChebyshevTo(ZoneCoord.Start));

        var village = ZoneGenerator.Generate(Plan, Plan.Villages[0]);
        foreach (var kind in new[] { ZoneSiteKind.Merchant, ZoneSiteKind.Deposit, ZoneSiteKind.Bed, ZoneSiteKind.PowerStone })
            Assert.NotNull(village.Find(kind));
    }

    [Fact]
    public void TheStartHasAFireABedAndASpawnPoint()
    {
        var start = ZoneGenerator.Generate(Plan, ZoneCoord.Start);

        Assert.NotNull(start.Find(ZoneSiteKind.Campfire));
        Assert.NotNull(start.Find(ZoneSiteKind.Bed));
        Assert.True(start.Map.IsWalkable(start.Find(ZoneSiteKind.Spawn)!.At));
    }

    [Theory]
    [InlineData(42UL)]
    [InlineData(7UL)]
    [InlineData(2026UL)]
    public void EveryZone_ReachesItsNeighboursAndItsSites(ulong seed)
    {
        var plan = new WorldPlan(seed);
        var last = OverworldRules.ZoneSize - 1;
        var mid = OverworldRules.ZoneSize / 2;

        foreach (var coord in ZoneCoord.All())
        {
            var zone = ZoneGenerator.Generate(plan, coord);
            var reachable = ZoneGenerator.Reachable(zone.Map, new Position(mid, mid));

            if (coord.Y > 0) Assert.Contains(new Position(mid, 0), reachable);
            if (coord.Y < OverworldRules.ZonesPerSide - 1) Assert.Contains(new Position(mid, last), reachable);
            if (coord.X > 0) Assert.Contains(new Position(0, mid), reachable);
            if (coord.X < OverworldRules.ZonesPerSide - 1) Assert.Contains(new Position(last, mid), reachable);

            Assert.All(zone.Sites, site => Assert.Contains(site.At, reachable));
            Assert.All(zone.Camps, camp => Assert.Contains(camp, reachable));
        }
    }

    [Fact]
    public void NeighbouringZones_MeetOnOpenGround()
    {
        var left = ZoneGenerator.Generate(Plan, new ZoneCoord(3, 4));
        var right = ZoneGenerator.Generate(Plan, new ZoneCoord(4, 4));
        var mid = OverworldRules.ZoneSize / 2;

        Assert.True(left.Map.IsWalkable(new Position(OverworldRules.ZoneSize - 1, mid)));
        Assert.True(right.Map.IsWalkable(new Position(0, mid)));
    }

    [Fact]
    public void TheWorldIsFencedAtItsEdge()
    {
        var corner = ZoneGenerator.Generate(Plan, new ZoneCoord(0, 0));

        Assert.Equal(TileType.Wall, corner.Map.GetTile(new Position(0, 10)));
        Assert.Equal(TileType.Wall, corner.Map.GetTile(new Position(10, 0)));
    }
}
