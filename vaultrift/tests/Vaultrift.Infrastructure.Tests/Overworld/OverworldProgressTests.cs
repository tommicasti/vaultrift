using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Randomness;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Overworld;

namespace Vaultrift.Infrastructure.Tests.Overworld;

public class OverworldProgressTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 4, 10, 0, 0, TimeSpan.Zero);

    [Fact]
    public void GearIdsCarryMaterialRarityAndBonuses()
    {
        var random = new SeededRandom(11);

        foreach (var material in Enum.GetValues<GearMaterial>())
        {
            foreach (var kind in OverworldGear.KindIds)
            {
                foreach (var rarity in new[] { Rarity.Common, Rarity.Rare, Rarity.Epic })
                {
                    var gear = OverworldGear.Roll(material, kind, rarity, random);

                    Assert.Equal(rarity, gear.Rarity);
                    Assert.Same(gear, ItemCatalog.Get(gear.Id));
                    Assert.Equal(OverworldGear.BaseOf(kind, material).Sum(modifier => modifier.Amount) <= gear.Modifiers.Sum(modifier => modifier.Amount), true);
                    Assert.Equal(OverworldGear.BonusesFor(rarity), gear.Id.Split('-').Length - 4);
                }
            }
        }
    }

    [Theory]
    [InlineData("ow-iron-sword-common-attack3")]
    [InlineData("ow-iron-sword-rare")]
    [InlineData("ow-gold-sword-common")]
    [InlineData("ow-iron-staff-common")]
    [InlineData("ow-iron-sword-legendary")]
    [InlineData("ow-iron-sword-rare-attack999")]
    public void MalformedGearIdsAreNotItems(string id) =>
        Assert.Null(OverworldGear.Find(id));

    [Fact]
    public void BetterMaterialsHitHarder()
    {
        var attack = Enum.GetValues<GearMaterial>()
            .Select(material => OverworldGear.BaseOf("sword", material).Single(modifier => modifier.Stat == StatType.Attack).Amount)
            .ToList();

        Assert.Equal(attack.Order(), attack);
        Assert.Equal(attack.Count, attack.Distinct().Count());
    }

    [Fact]
    public void LootInTheSwampIsIron()
    {
        var loot = new OverworldLoot(OverworldProgress.LootOf(OverworldBiome.Swamp), new SeededRandom(4));

        var recast = loot.Recast(new ItemInstance(ItemCatalog.Get("sword-rare")))!;

        Assert.True(recast.Id.StartsWith("ow-iron-sword-rare-", StringComparison.Ordinal));
        Assert.Equal(Rarity.Rare, recast.Rarity);
        Assert.True(recast.Definition.Name.StartsWith("Iron", StringComparison.Ordinal));
    }

    [Fact]
    public void LegendariesTakeTheZoneMaterialWhilePotionsStayAsTheyAre()
    {
        var loot = new OverworldLoot(GearMaterial.Steel, new SeededRandom(4));
        var legendary = ItemCatalog.Equipment.First(item => item.Rarity == Rarity.Legendary);

        Assert.Equal(OverworldGear.AttunedId(GearMaterial.Steel, legendary.Id), loot.Recast(new ItemInstance(legendary))!.Id);
        Assert.Equal("potion-healing", loot.Recast(new ItemInstance(ItemCatalog.Get("potion-healing")))!.Id);
    }

    [Fact]
    public void OfferingMonstersDropTheirOffering()
    {
        var spider = new Enemy(1, new Position(1, 1), BestiaryCatalog.Get("spider"));
        var loot = new OverworldLoot(GearMaterial.Flint, new AlwaysLow());

        Assert.Equal("offering-spider-silk", loot.RollDrop(spider, new LootContext(null, 0))!.Id);
        Assert.Equal(0.40, OverworldLoot.OfferingChance(spider));
        Assert.Null(OverworldLoot.OfferingOf(new Enemy(2, new Position(1, 1), BestiaryCatalog.Get("slime"))));
    }

    [Fact]
    public void OfferingsStackInTheBackpack()
    {
        var inventory = new Inventory();
        var silk = new ItemInstance(ItemCatalog.Get("offering-spider-silk"));

        inventory.TryAdd(silk);
        inventory.TryAdd(silk);

        Assert.Single(inventory.Entries);
        Assert.Equal(2, inventory.Entries[0].Quantity);
    }

    [Fact]
    public void DungeonsHaveThreeToFiveFloorsAndAGuardianAtTheBottom()
    {
        foreach (var step in OverworldProgress.Steps)
        {
            var floors = OverworldDungeon.FloorsOf(42, step.Biome);
            Assert.InRange(floors, OverworldProgress.MinDungeonFloors, OverworldProgress.MaxDungeonFloors);

            var top = OverworldDungeon.Create(42, step.Biome, 1, 10, guardianReady: true);
            var bottom = OverworldDungeon.Create(42, step.Biome, floors, 10, guardianReady: true);
            var empty = OverworldDungeon.Create(42, step.Biome, floors, 10, guardianReady: false);
            var guardian = BiomeCatalog.Get(step.DungeonBiomeId).BossId;

            Assert.Equal(step.DungeonBiomeId, top.Biome);
            Assert.DoesNotContain(top.Enemies, enemy => enemy.Kind.IsBoss);
            Assert.Contains(bottom.Enemies, enemy => enemy.Kind.Id == guardian);
            Assert.DoesNotContain(empty.Enemies, enemy => enemy.Kind.IsBoss);
            Assert.NotNull(top.Stairs);
            Assert.NotNull(top.Waystone);
            Assert.Equal(top.Map.ToRows(), OverworldDungeon.Create(42, step.Biome, 1, 10, guardianReady: true).Map.ToRows());
        }
    }

    [Fact]
    public void TheRiftHoldsTheCustode()
    {
        var rift = OverworldDungeon.Create(42, OverworldBiome.Volcano, 1, 40, guardianReady: true);

        Assert.Equal(1, OverworldDungeon.FloorsOf(42, OverworldBiome.Volcano));
        Assert.Contains(rift.Enemies, enemy => enemy.Kind.Id == "custode");
    }

    [Fact]
    public void EachBossOpensTheNextDungeon()
    {
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 42);

        Assert.True(world.CanEnterDungeon(OverworldBiome.Forest));
        Assert.False(world.CanEnterDungeon(OverworldBiome.Swamp));
        Assert.False(world.CanEnterDungeon(OverworldBiome.Volcano));

        world.Beat("troll");

        Assert.True(world.CanEnterDungeon(OverworldBiome.Swamp));
        Assert.False(world.CanEnterDungeon(OverworldBiome.Snow));

        world.Beat("dune-scorpion");

        Assert.True(world.CanEnterDungeon(OverworldBiome.Volcano));
    }

    [Fact]
    public void PowersHaveADurationAndALongCooldown()
    {
        var hero = Guid.NewGuid();
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 42);

        Assert.False(world.UsePower(hero, 300, 1200));

        world.Unlock(HeroBoon.Swift);
        world.Choose(hero, HeroBoon.Swift);

        Assert.True(world.UsePower(hero, 300, 1200));
        Assert.Equal(HeroBoon.Swift, world.ActiveBoons(hero));

        world.Play(300);

        Assert.Equal(HeroBoon.None, world.ActiveBoons(hero));
        Assert.False(world.UsePower(hero, 300, 1200));

        world.Play(900);

        Assert.True(world.UsePower(hero, 300, 1200));
    }

    [Fact]
    public void GuardiansReturnOncePerDay()
    {
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 42);

        world.GuardianBeaten(OverworldBiome.Forest);

        Assert.False(world.IsGuardianReady(OverworldBiome.Forest));
        world.Play(OverworldClock.CycleSeconds);
        Assert.True(world.IsGuardianReady(OverworldBiome.Forest));
    }

    [Fact]
    public void ProgressComesBackFromTheSave()
    {
        var hero = Guid.NewGuid();
        var world = OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 42);
        world.Awaken(OverworldBiome.Forest);
        world.Unlock(HeroBoon.Swift);
        world.Choose(hero, HeroBoon.Swift);
        world.UsePower(hero, 300, 1200);
        world.GuardianBeaten(OverworldBiome.Swamp);

        var restored = OverworldSession.Restore(world.ToEntry(Now));

        Assert.True(restored.IsAwakened(OverworldBiome.Forest));
        Assert.True(restored.IsUnlocked(HeroBoon.Swift));
        Assert.Equal(HeroBoon.Swift, restored.ChosenPower(hero));
        Assert.True(restored.IsPowerActive(hero));
        Assert.False(restored.IsGuardianReady(OverworldBiome.Swamp));
    }

    [Fact]
    public void EveryProgressItemIsInTheCatalog()
    {
        foreach (var item in OverworldProgress.Items)
            Assert.Same(item, ItemCatalog.Get(item.Id));

        Assert.Equal(15, OverworldProgress.Items.Select(item => item.Id).Distinct().Count());
    }

    private sealed class AlwaysLow : IRandom
    {
        public double NextDouble() => 0.01;
    }
}
