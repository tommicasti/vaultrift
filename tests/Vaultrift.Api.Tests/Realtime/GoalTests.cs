using Vaultrift.Api.Realtime;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Infrastructure.Accounts;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Overworld;
using Vaultrift.Infrastructure.Persistence;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Api.Tests.Realtime;

public sealed class GoalTests
{
    private const string Connection = "probe";
    private static readonly DateTimeOffset Now = new(2026, 12, 17, 12, 0, 0, TimeSpan.Zero);
    private static readonly string[] Survival = ["wood", "bench", "flint", "shelter", "bed", "fire"];

    [Fact]
    public void ANewHeroStartsWithSurvivalGoalsThatCanAllBeDoneBeforeAnyBoss()
    {
        var (room, _, _) = Open();

        var (chapter, goals) = room.GoalsOf(Connection);

        Assert.Equal(OverworldRoom.SurvivalChapter, chapter);
        Assert.Equal(Survival, goals.Select(goal => goal.Id));
        Assert.All(goals, goal => Assert.False(goal.Done));
        Assert.All(goals, goal => Assert.DoesNotContain("pickaxe", goal.Hint, StringComparison.OrdinalIgnoreCase));
        Assert.Null(OverworldCraft.Recipes.Single(recipe => recipe.ItemId == OverworldGear.IdOf(GearMaterial.Flint, "sword", Rarity.Common, [])).RequiredBoss);
    }

    [Fact]
    public void AReachedGoalStaysDoneAndIsSavedWithTheWorld()
    {
        var (room, world, hero) = Open();
        var player = room.PlayerOf(Connection)!;

        for (var piece = 0; piece < 10; piece++)
            player.Inventory.TryAdd(new ItemInstance(ItemCatalog.Get(OverworldCraft.Wood)));

        Assert.True(Done(room, "wood"));

        foreach (var entry in player.Inventory.Entries.Where(entry => entry.Item.Id == OverworldCraft.Wood).ToList())
            player.Inventory.Remove(entry.Id);

        Assert.True(Done(room, "wood"));

        var restored = OverworldSession.FromSave(world.Id, world.AccountId, OverworldSave.FromJson(world.ToSave().ToJson()), Now);
        Assert.Contains("wood", restored.GoalsOf(hero.Id));
    }

    [Fact]
    public void TheForestTrollChapterOpensOnceSurvivalIsDone()
    {
        var (room, world, hero) = Open();

        foreach (var goal in Survival)
            world.ReachGoal(hero.Id, goal);

        var (chapter, goals) = room.GoalsOf(Connection);

        Assert.Equal($"The {BestiaryCatalog.Get("troll").Name}", chapter);
        Assert.Equal(["silk", "grotto", "troll", "stride", "pickaxe", "bronze", "armour"], goals.Select(goal => goal.Id));
        Assert.All(goals, goal => Assert.False(goal.Done));
        Assert.Contains("troll", OverworldCraft.Recipes.Single(recipe => recipe.ItemId == OverworldCraft.Pickaxe).RequiredBoss);
    }

    [Fact]
    public void BeatingTheTrollChecksOffTheStepsThatLedToIt()
    {
        var (room, world, hero) = Open();

        foreach (var goal in Survival)
            world.ReachGoal(hero.Id, goal);
        world.Beat("troll");

        var goals = room.GoalsOf(Connection).Goals.ToDictionary(goal => goal.Id, goal => goal.Done);

        Assert.True(goals["silk"]);
        Assert.True(goals["grotto"]);
        Assert.True(goals["troll"]);
        Assert.False(goals["pickaxe"]);
    }

    [Fact]
    public void ChaptersFollowTheBiomesInOrderAndNeverRepeatAGoal()
    {
        var (room, world, hero) = Open();
        var chapters = new List<string>();
        var ids = new List<string>();

        for (var round = 0; round < 10; round++)
        {
            var (chapter, goals) = room.GoalsOf(Connection);
            if (chapters.Count > 0 && chapters[^1] == chapter)
                break;
            chapters.Add(chapter);
            ids.AddRange(goals.Select(goal => goal.Id));
            foreach (var goal in goals)
                world.ReachGoal(hero.Id, goal.Id);
        }

        var bosses = OverworldProgress.Steps.Select(step => $"The {BestiaryCatalog.Get(OverworldCatalog.Of(step.Biome).AltarBossId).Name}");
        Assert.Equal([OverworldRoom.SurvivalChapter, .. bosses], chapters);
        Assert.Equal(ids.Count, ids.Distinct().Count());
        Assert.All(room.GoalsOf(Connection).Goals, goal => Assert.True(goal.Done));
    }

    [Fact]
    public void TheSwampChapterAsksForWhatTheSwampAltarReallyWants()
    {
        var (room, world, hero) = Open();
        foreach (var goal in Survival.Concat(["silk", "grotto", "troll", "stride", "pickaxe", "bronze", "armour"]))
            world.ReachGoal(hero.Id, goal);

        var (chapter, goals) = room.GoalsOf(Connection);
        var swamp = OverworldProgress.StepOf(OverworldBiome.Swamp)!;

        Assert.Equal($"The {BestiaryCatalog.Get("spider-queen").Name}", chapter);
        Assert.Equal(["swamp-reach", "swamp-offering", "swamp-relic", "swamp-boss", "swamp-power", "swamp-iron", "swamp-weapon"], goals.Select(goal => goal.Id));
        Assert.Contains($"{OverworldCatalog.Of(OverworldBiome.Swamp).Offerings} {swamp.Offering.Name.ToLowerInvariant()}", goals[1].Title);
        Assert.Contains(OverworldProgress.DungeonName(OverworldBiome.Swamp), goals[2].Title);
        Assert.Contains(swamp.PowerName, goals[4].Title);
    }

    private static bool Done(OverworldRoom room, string id) => room.GoalsOf(Connection).Goals.Single(goal => goal.Id == id).Done;

    private static (OverworldRoom Room, OverworldSession World, HeroSession Hero) Open()
    {
        var vault = new VaultService(new MemoryVaultRepository(), new MemoryAccountRepository(), new MemorySaveRepository());
        var account = Guid.NewGuid();
        var world = OverworldSession.Start(Guid.NewGuid(), account, Now, 42);
        var hero = HeroSession.Create(Guid.NewGuid(), account, ClassCatalog.Find("knight")!, "Probe", Now);
        var room = new OverworldRoom("PROBE1", Connection, world, false, vault, vault, Now);
        Assert.NotNull(room.Enter(Connection, hero, Now));
        return (room, world, hero);
    }
}
