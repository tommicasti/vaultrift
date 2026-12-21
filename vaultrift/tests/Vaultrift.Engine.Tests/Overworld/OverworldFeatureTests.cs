using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.World;

namespace Vaultrift.Engine.Tests.Overworld;

public class OverworldFeatureTests
{
    private static readonly WorldPlan Plan = new(42);

    private static IEnumerable<Zone> AllZones(WorldPlan plan) =>
        Enumerable.Range(0, OverworldRules.ZonesPerSide * OverworldRules.ZonesPerSide)
            .Select(index => ZoneGenerator.Generate(plan, new ZoneCoord(index % OverworldRules.ZonesPerSide, index / OverworldRules.ZonesPerSide)));

    [Fact]
    public void EveryZoneHasSomethingToFind()
    {
        foreach (var zone in AllZones(Plan))
            Assert.True(zone.Features.Count + zone.Sites.Count(site => site.Kind == ZoneSiteKind.Shrine) >= 1, $"Zone {zone.Coord} is empty.");
    }

    [Fact]
    public void TheWorldHoldsEveryKindOfPlace()
    {
        var zones = AllZones(Plan).ToList();
        var kinds = zones.SelectMany(zone => zone.Features).Select(feature => feature.Kind).ToHashSet();

        Assert.True(kinds.SetEquals(Enum.GetValues<ZoneFeatureKind>()));
        Assert.Contains(zones, zone => zone.Sites.Any(site => site.Kind == ZoneSiteKind.Shrine));
        Assert.True(zones.Sum(zone => zone.Chests.Count) >= 40);
    }

    [Fact]
    public void EveryChestCanBeReachedFromTheCenter()
    {
        foreach (var zone in AllZones(Plan))
        {
            var reachable = ZoneGenerator.Reachable(zone.Map, new Position(OverworldRules.ZoneSize / 2, OverworldRules.ZoneSize / 2));
            foreach (var chest in zone.Chests)
                Assert.Contains(chest.At, reachable);
        }
    }

    [Fact]
    public void PlacesKeepClearOfSitesAndOfEachOther()
    {
        foreach (var zone in AllZones(Plan))
        {
            foreach (var feature in zone.Features)
            {
                Assert.All(zone.Sites, site => Assert.True(Math.Abs(site.At.X - feature.At.X) + Math.Abs(site.At.Y - feature.At.Y) > feature.Radius + 2));
                Assert.All(zone.Features.Where(other => other != feature), other =>
                    Assert.True(Math.Max(Math.Abs(other.At.X - feature.At.X), Math.Abs(other.At.Y - feature.At.Y)) > feature.Radius + other.Radius));
                Assert.All(feature.Props, prop => Assert.Equal(TileType.Wall, zone.Map.GetTile(prop)));
            }

            Assert.True(zone.Sites.Count(site => site.Kind == ZoneSiteKind.Shrine) <= 1);
        }
    }

    [Fact]
    public void SafeZonesHaveNoGuardedPlaces()
    {
        foreach (var zone in AllZones(Plan).Where(zone => zone.IsSafe))
            Assert.DoesNotContain(zone.Features, feature => feature.Kind is ZoneFeatureKind.Ruins or ZoneFeatureKind.Camp or ZoneFeatureKind.Graveyard);
    }

    [Fact]
    public void VolcanoPoolsAreLava()
    {
        var pools = AllZones(Plan).SelectMany(zone => zone.Features.Where(feature => feature.Kind == ZoneFeatureKind.Pond).Select(feature => (zone, feature))).ToList();

        foreach (var (zone, pond) in pools)
            Assert.Equal(pond.Biome == OverworldBiome.Volcano ? TileType.Lava : TileType.Water, zone.Map.GetTile(pond.At));
    }

    [Fact]
    public void PlacesComeBackTheSameFromTheSeed()
    {
        var first = ZoneGenerator.Generate(new WorldPlan(7), new ZoneCoord(2, 6));
        var second = ZoneGenerator.Generate(new WorldPlan(7), new ZoneCoord(2, 6));

        Assert.Equal(first.Features.Select(feature => (feature.Kind, feature.At)), second.Features.Select(feature => (feature.Kind, feature.At)));
        Assert.Equal(first.Chests, second.Chests);
    }
}
