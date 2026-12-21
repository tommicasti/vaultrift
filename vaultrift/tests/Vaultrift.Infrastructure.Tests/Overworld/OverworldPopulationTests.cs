using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Randomness;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Overworld;

namespace Vaultrift.Infrastructure.Tests.Overworld;

public class OverworldPopulationTests
{
    private static readonly WorldPlan Plan = new(42);

    [Fact]
    public void CampsHoldMonstersOfTheirBiome_AtTheLevelOfTheirBiomeAndDistance()
    {
        var checkedEnemies = 0;

        foreach (var coord in ZoneCoord.All().Where(coord => coord.X % 3 == 0))
        {
            var zone = ZoneGenerator.Generate(Plan, coord);

            foreach (var enemy in OverworldPopulation.Spawn(zone, Plan.Seed).Where(enemy => !enemy.Kind.IsTimid))
            {
                var near = zone.Camps.Concat(zone.Strays)
                    .Select(camp => (Camp: camp, Distance: Math.Abs(camp.X - enemy.Position.X) + Math.Abs(camp.Y - enemy.Position.Y)))
                    .OrderBy(pair => pair.Distance)
                    .ToList();
                var owners = near.Where(pair => pair.Distance <= near[0].Distance + 6).Select(pair => pair.Camp).ToList();

                Assert.Contains(owners, camp => OverworldCatalog.MonstersOf(zone.BiomeAt(camp)).Contains(enemy.Kind.Id)
                    && OverworldPopulation.LevelOf(zone, camp) == enemy.Level);
                Assert.True(enemy.Level <= zone.Level + OverworldPopulation.LevelReach);
                Assert.True(zone.Map.IsWalkable(enemy.Position));
                checkedEnemies++;
            }
        }

        Assert.True(checkedEnemies > 50);
    }

    [Fact]
    public void GentleZonesHaveHerdsOfAnimalsThatGiveMeat()
    {
        var animals = ZoneCoord.All().SelectMany(coord => OverworldPopulation.Spawn(ZoneGenerator.Generate(Plan, coord), Plan.Seed)).Where(enemy => enemy.Kind.IsTimid).ToList();
        var loot = new OverworldLoot(GearMaterial.Flint, new SeededRandom(1));

        Assert.True(animals.Count > 40);
        Assert.Contains(animals, animal => animal.Kind.Id == "deer");
        Assert.Contains(animals, animal => animal.Kind.Id == "sand-crab");
        Assert.Equal(OverworldCraft.RawMeat, loot.RollDrop(animals[0], new LootContext(null, 0))!.Id);
    }

    [Fact]
    public void VillagesAndTheStartStaySafe()
    {
        foreach (var coord in Plan.Villages.Append(ZoneCoord.Start))
        {
            var zone = ZoneGenerator.Generate(Plan, coord);
            var centre = new Position(OverworldRules.ZoneSize / 2, OverworldRules.ZoneSize / 2);

            Assert.All(OverworldPopulation.Spawn(zone, Plan.Seed), enemy =>
                Assert.True(Math.Abs(enemy.Position.X - centre.X) + Math.Abs(enemy.Position.Y - centre.Y) > ZoneGenerator.SafeRadius));
        }
    }

    [Fact]
    public void EnemyIds_DoNotClashBetweenZones()
    {
        var ids = ZoneCoord.All()
            .SelectMany(coord => OverworldPopulation.Spawn(ZoneGenerator.Generate(Plan, coord), Plan.Seed))
            .Select(enemy => enemy.Id)
            .ToList();

        Assert.Equal(ids.Count, ids.Distinct().Count());
    }

    [Fact]
    public void EveryAltarHasABossAndAnOffering_ExceptTheVolcano()
    {
        foreach (var info in OverworldCatalog.All)
        {
            Assert.NotNull(Vaultrift.Infrastructure.Content.BestiaryCatalog.Get(info.AltarBossId));
            if (info.Biome == OverworldBiome.Volcano)
                continue;

            Assert.Contains(info.OfferingMonsterId, OverworldCatalog.MonstersOf(info.Biome));
            Assert.InRange(info.Offerings, 5, 10);
        }
    }
}
