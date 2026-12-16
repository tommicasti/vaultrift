using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Randomness;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Overworld;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Infrastructure.Tests.Overworld;

public class OverworldSessionTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 4, 10, 0, 0, TimeSpan.Zero);

    [Fact]
    public void ASaveKeepsOnlyWhatChanged()
    {
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 42);
        world.Visit(ZoneCoord.Start);

        var save = world.ToSave();

        Assert.Equal(42UL, save.Seed);
        Assert.Null(save.Zones);
        Assert.Null(save.Beds);
        Assert.Equal([ZoneCoord.Start.Index], save.Visited);
    }

    [Fact]
    public void AWorldComesBackFromItsSave()
    {
        var hero = Guid.NewGuid();
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 7);
        var village = world.Plan.Villages[0];
        world.SetBed(hero, village, new Position(12, 30));
        world.StateOf(village).Clear(2);
        world.Beat("troll");
        world.Play(125.5);

        var entry = world.ToEntry(Now);
        var restored = OverworldSession.Restore(entry);

        Assert.Equal(VaultKind.Overworld, entry.Kind);
        Assert.Equal(7UL, restored.Seed);
        Assert.Equal(125, restored.PlaySeconds);
        Assert.Equal(new OverworldBed(hero, village.Index, 12, 30), restored.SpawnOf(hero));
        Assert.True(restored.StateOf(village).IsCleared(2));
        Assert.Contains("troll", restored.BossesBeaten);
        Assert.True(restored.IsVolcanoSealed);
    }

    [Fact]
    public void WithoutABedAHeroWakesAtTheStart()
    {
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 42);
        var spawn = world.SpawnOf(Guid.NewGuid());
        var start = world.ZoneAt(ZoneCoord.Start).Find(ZoneSiteKind.Spawn)!;

        Assert.Equal(ZoneCoord.Start.Index, spawn.Zone);
        Assert.Equal(start.At, new Position(spawn.X, spawn.Y));
    }

    [Fact]
    public void BeatingTheScorpionLiftsTheVeil()
    {
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 42);
        var sealedRift = world.ZoneAt(world.Plan.Rift);

        world.Beat(OverworldSession.VeilBoss);

        Assert.False(world.IsVolcanoSealed);
        Assert.NotSame(sealedRift, world.ZoneAt(world.Plan.Rift));
        Assert.DoesNotContain(world.ZoneAt(world.Plan.Rift).Map.ToRows(), row => row.Contains('F'));
    }

    [Fact]
    public void TheClockTurnsToNightAndSleepBringsTheDawn()
    {
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 42);

        Assert.False(world.Play(OverworldClock.DaySeconds - 1));
        Assert.True(world.Play(1));
        Assert.True(world.IsNight);

        world.SkipToDawn();

        Assert.False(world.IsNight);
        Assert.Equal(0, OverworldClock.TimeOfDay(world.PlaySeconds));
    }

    [Fact]
    public void ClearedCampsReturnOnlyAfterTwentyMinutesAway()
    {
        var state = new ZoneState(3);
        state.Clear(0);
        state.Leave(100);

        Assert.False(state.Refresh(100 + ZoneState.RespawnSeconds - 1));
        Assert.True(state.IsCleared(0));
        Assert.True(state.Refresh(100 + ZoneState.RespawnSeconds));
        Assert.False(state.IsCleared(0));
        Assert.Equal(1, state.Generation);
    }

    [Fact]
    public void ARespawnedCampHoldsNewMonsters()
    {
        var plan = new WorldPlan(42);
        var coord = ZoneCoord.All().First(zone => ZoneGenerator.Generate(plan, zone).Camps.Count >= 3);
        var zone = ZoneGenerator.Generate(plan, coord);

        var first = OverworldPopulation.SpawnCamps(zone, plan.Seed);
        var again = OverworldPopulation.SpawnCamps(zone, plan.Seed);
        var later = OverworldPopulation.SpawnCamps(zone, plan.Seed, generation: 1);

        var herds = first.Count - zone.Camps.Count - zone.Strays.Count;

        Assert.InRange(herds, 0, 1);
        Assert.All(first.Skip(zone.Camps.Count).Take(zone.Strays.Count), stray => Assert.Single(stray));
        Assert.All(first.Skip(zone.Camps.Count + zone.Strays.Count).SelectMany(herd => herd), animal => Assert.True(animal.Kind.IsTimid));
        Assert.Equal(first.SelectMany(camp => camp).Select(enemy => (enemy.Kind.Id, enemy.Position)), again.SelectMany(camp => camp).Select(enemy => (enemy.Kind.Id, enemy.Position)));
        Assert.NotEqual(first.SelectMany(camp => camp).Select(enemy => (enemy.Kind.Id, enemy.Position)), later.SelectMany(camp => camp).Select(enemy => (enemy.Kind.Id, enemy.Position)));
    }

    [Fact]
    public void SomeMonstersWanderAlone()
    {
        var plan = new WorldPlan(42);
        var zones = ZoneCoord.All().Select(coord => ZoneGenerator.Generate(plan, coord)).ToList();

        Assert.All(zones, zone => Assert.NotEmpty(zone.Strays));
        Assert.All(zones.Where(zone => !zone.IsSafe), zone => Assert.InRange(zone.Strays.Count, 3, 6));
        Assert.All(zones, zone => Assert.All(zone.Strays, stray => Assert.True(zone.Map.IsWalkable(stray))));
    }

    [Theory]
    [InlineData("12345", 12345UL)]
    [InlineData("  777 ", 777UL)]
    public void ANumericSeedIsTakenAsItIs(string text, ulong expected) =>
        Assert.Equal(expected, OverworldSeed.Parse(text));

    [Fact]
    public void AWordSeedAlwaysGivesTheSameWorld()
    {
        Assert.Null(OverworldSeed.Parse("   "));
        Assert.Equal(OverworldSeed.Parse("Vaultrift"), OverworldSeed.Parse("vaultrift"));
        Assert.NotEqual(OverworldSeed.Parse("Vaultrift"), OverworldSeed.Parse("Valheim"));
    }

    [Fact]
    public void TheVillageMerchantAlwaysSellsALantern()
    {
        var merchant = OverworldMerchant.Open(new Position(3, 3), 12, new SeededRandom(5));

        Assert.Contains(merchant.Offers, offer => offer.Item.Definition.Id == ItemCatalog.LanternIron && offer.Kind == Engine.Gameplay.OfferKind.Unlimited);
        Assert.Equal(OverworldMerchant.GearOffers + 1, merchant.Offers.Count);
    }

    [Fact]
    public void LanternsLightTheirTilesAndNeverDropInDungeons()
    {
        Assert.Equal(6, ItemCatalog.LightOf(ItemCatalog.Get(ItemCatalog.LanternIron)));
        Assert.Equal(7, ItemCatalog.LightOf(ItemCatalog.Get(ItemCatalog.LanternBronze)));
        Assert.Equal(7, ItemCatalog.LightOf(ItemCatalog.Get(ItemCatalog.LanternSpirit)));
        Assert.Equal(0, ItemCatalog.LightOf(ItemCatalog.Equipment[0]));
        Assert.DoesNotContain(ItemCatalog.Equipment, item => item.Kind == EquipmentKind.Lantern);
        Assert.Equal(3, ItemCatalog.Lanterns.Count);
    }
}
