using Vaultrift.Api.Realtime;
using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Infrastructure.Accounts;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Overworld;
using Vaultrift.Infrastructure.Persistence;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Api.Tests.Realtime;

public sealed class QuestTests
{
    private const string Connection = "probe";
    private static readonly DateTimeOffset Now = new(2026, 12, 17, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void EveryQuestPointsAtARealMonsterOrItem()
    {
        Assert.Equal(OverworldQuests.All.Count, OverworldQuests.All.Select(quest => quest.Id).Distinct().Count());

        foreach (var quest in OverworldQuests.All)
        {
            Assert.False(string.IsNullOrWhiteSpace(quest.TargetName));
            Assert.True(quest.Needed > 0 && quest.Coins > 0 && quest.Experience > 0);
        }

        foreach (var step in OverworldProgress.Steps)
            Assert.Contains(OverworldQuests.AltarQuestOf(step.Biome)!.Target, OverworldCatalog.MonstersOf(step.Biome));
    }

    [Fact]
    public void TheMerchantOffersHisFirstTaskOnlyWhenYouStandBesideHim()
    {
        var (room, _, _) = Open();
        var first = OverworldQuests.MerchantChain[0];

        Assert.False(room.AcceptQuest(Connection, first.Id).Ok);
        Assert.NotNull(room.VisitSite(Connection, ZoneSiteKind.Merchant));

        var offer = Assert.Single(room.OverworldOf(Connection)!.Quests!);
        Assert.Equal(first.Id, offer.Id);
        Assert.Equal(OverworldRoom.QuestAvailable, offer.State);
        Assert.Equal("Merchant", offer.Giver);
        Assert.False(room.AcceptQuest(Connection, OverworldQuests.MerchantChain[1].Id).Ok);
    }

    [Fact]
    public void AGatherTaskIsReadyWhenTheBackpackHoldsEnoughAndTakesThemOnTurnIn()
    {
        var (room, _, player) = Open();
        var quest = OverworldQuests.MerchantChain[0];
        room.VisitSite(Connection, ZoneSiteKind.Merchant);
        Assert.True(room.AcceptQuest(Connection, quest.Id).Ok);
        Give(player, quest.Target, quest.Needed - 1);

        var active = room.OverworldOf(Connection)!.Quests!.Single(view => view.Id == quest.Id);
        Assert.Equal(OverworldRoom.QuestActive, active.State);
        Assert.Equal(quest.Needed - 1, active.Count);
        Assert.False(room.TurnInQuest(Connection, quest.Id).Ok);

        Give(player, quest.Target, 2);
        Assert.Equal(OverworldRoom.QuestReady, room.OverworldOf(Connection)!.Quests!.Single(view => view.Id == quest.Id).State);

        var coins = player.Coins;
        var (level, experience) = (player.Level, player.Experience);
        Assert.True(room.TurnInQuest(Connection, quest.Id).Ok);

        Assert.Equal(1, Count(player, quest.Target));
        Assert.Equal(coins + quest.Coins, player.Coins);
        Assert.True(player.Level > level || player.Experience > experience);
        Assert.False(room.TurnInQuest(Connection, quest.Id).Ok);

        var next = Assert.Single(room.OverworldOf(Connection)!.Quests!);
        Assert.Equal(OverworldQuests.MerchantChain[1].Id, next.Id);
    }

    [Fact]
    public void KillsCountOnlyForTheRightMonsterAndStopAtTheGoal()
    {
        var (room, world, _) = Open();
        var site = room.VisitSite(Connection, ZoneSiteKind.Altar);
        Assert.NotNull(site);
        var quest = OverworldQuests.AltarQuestOf(site.Biome)!;

        Assert.True(room.AcceptQuest(Connection, quest.Id).Ok);
        room.Slay(Connection, "deer", 5);
        room.Slay(Connection, quest.Target, quest.Needed + 4);

        var view = room.OverworldOf(Connection)!.Quests!.Single(found => found.Id == quest.Id);
        Assert.Equal(quest.Needed, view.Count);
        Assert.Equal(OverworldRoom.QuestReady, view.State);
        Assert.True(view.GiverNear);
        Assert.Equal(quest.Needed, world.QuestOf(HeroOf(world), quest.Id)!.Count);
    }

    [Fact]
    public void QuestProgressSurvivesASaveAndReload()
    {
        var (room, world, _) = Open();
        var site = room.VisitSite(Connection, ZoneSiteKind.Altar)!;
        var quest = OverworldQuests.AltarQuestOf(site.Biome)!;
        room.AcceptQuest(Connection, quest.Id);
        room.Slay(Connection, quest.Target, 2);

        var restored = OverworldSession.FromSave(world.Id, world.AccountId, OverworldSave.FromJson(world.ToSave().ToJson()), Now);
        var hero = HeroOf(world);

        Assert.Equal(2, restored.QuestOf(hero, quest.Id)!.Count);
        Assert.False(restored.QuestOf(hero, quest.Id)!.Done);
        Assert.Null(OverworldSave.FromJson(OverworldSession.Start(Guid.NewGuid(), Guid.NewGuid(), Now, 1).ToSave().ToJson()).Quests);
    }

    private static Guid HeroOf(OverworldSession world) => world.ToSave().Quests!.Single().Hero;

    private static void Give(Player player, string item, int quantity) =>
        Assert.True(player.Receive(new ItemInstance(ItemCatalog.Get(item)), quantity));

    private static int Count(Player player, string item) =>
        player.Inventory.Entries.Where(entry => entry.Item.Id == item).Sum(entry => entry.Quantity);

    private static (OverworldRoom Room, OverworldSession World, Player Player) Open()
    {
        var vault = new VaultService(new MemoryVaultRepository(), new MemoryAccountRepository(), new MemorySaveRepository());
        var account = Guid.NewGuid();
        var world = OverworldSession.Start(Guid.NewGuid(), account, Now, 42);
        var hero = HeroSession.Create(Guid.NewGuid(), account, ClassCatalog.Find("knight")!, "Probe", Now);
        var room = new OverworldRoom("PROBE1", Connection, world, false, vault, vault, Now);
        Assert.NotNull(room.Enter(Connection, hero, Now));
        return (room, world, room.PlayerOf(Connection)!);
    }
}
