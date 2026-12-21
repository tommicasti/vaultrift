using Vaultrift.Engine.Overworld;
using Vaultrift.Infrastructure.Overworld;

namespace Vaultrift.Infrastructure.Tests.Overworld;

public class OverworldPlacesTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 9, 0, 0, TimeSpan.Zero);

    [Fact]
    public void ALootedChestFillsUpAgainAfterThreeDays()
    {
        var state = new ZoneState(3);
        state.Loot(1, 100);

        Assert.True(state.IsLooted(1));
        Assert.Equal(0, state.Restock(100 + OverworldPlaces.ChestRefillSeconds - 1, OverworldPlaces.ChestRefillSeconds));
        Assert.Equal(1, state.Restock(100 + OverworldPlaces.ChestRefillSeconds, OverworldPlaces.ChestRefillSeconds));
        Assert.False(state.IsLooted(1));
        Assert.True(state.IsEmpty);
    }

    [Fact]
    public void LootedChestsAndPrayersComeBackFromTheSave()
    {
        var hero = Guid.NewGuid();
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 42);
        world.StateOf(ZoneCoord.Start).Loot(2, 50);
        world.Pray(hero, ZoneCoord.Start);

        var restored = OverworldSession.Restore(world.ToEntry(Now));

        Assert.True(restored.StateOf(ZoneCoord.Start).IsLooted(2));
        Assert.Equal(OverworldPlaces.PrayerSeconds, restored.PrayerReadyIn(hero, ZoneCoord.Start));
        Assert.Equal(0, restored.PrayerReadyIn(hero, new ZoneCoord(0, 0)));
    }

    [Fact]
    public void AGraveyardMimicIsARareMimicAtItsChest()
    {
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 42);
        var (zone, index) = Enumerable.Range(0, OverworldRules.ZonesPerSide * OverworldRules.ZonesPerSide)
            .Select(i => world.ZoneAt(new ZoneCoord(i % OverworldRules.ZonesPerSide, i / OverworldRules.ZonesPerSide)))
            .SelectMany(found => found.Chests.Select((chest, position) => (found, position)).Where(pair => pair.found.Chests[pair.position].Mimic))
            .First();

        var mimic = OverworldPopulation.Mimic(zone, index);

        Assert.Equal("mimic", mimic.Kind.Id);
        Assert.Equal(zone.Chests[index].At, mimic.Position);
        Assert.Equal(Engine.Items.Rarity.Rare, mimic.Rarity);
    }

    [Fact]
    public void PondsHaveTheirBiomeName()
    {
        Assert.Equal("Oasis", OverworldPlaces.NameOf(ZoneFeatureKind.Pond, OverworldBiome.Desert));
        Assert.Equal("Lava Pool", OverworldPlaces.NameOf(ZoneFeatureKind.Pond, OverworldBiome.Volcano));
        Assert.Equal("Ruins", OverworldPlaces.NameOf(ZoneFeatureKind.Ruins, OverworldBiome.Forest));
    }
}
