using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Overworld;

namespace Vaultrift.Api.Realtime;

public sealed partial class OverworldRoom
{
    public const string QuestAvailable = "Available";
    public const string QuestActive = "Active";
    public const string QuestReady = "Ready";

    public LiveOverworldResponse AcceptQuest(string connectionId, string questId) => Progress(connectionId, member =>
    {
        if (OverworldQuests.Find(questId) is not { } quest || !Offers(member, quest))
            return (false, "Nobody here offers that task.");

        if (!_world.AcceptQuest(member.Session.Id, quest.Id))
            return (false, "You already took that task.");

        SaveWorld();
        return (true, $"New task: {quest.Title}. {quest.Objective}.");
    });

    public LiveOverworldResponse TurnInQuest(string connectionId, string questId) => Progress(connectionId, member =>
    {
        if (OverworldQuests.Find(questId) is not { } quest || !GiverNear(member, quest))
            return (false, "Bring it back to whoever asked.");

        if (StateOf(member, quest) != QuestReady)
            return (false, "The task is not finished yet.");

        if (quest.Task == QuestTask.Gather)
            Consume(member.Session.Player, quest.Target, quest.Needed);

        _world.FinishQuest(member.Session.Id, quest.Id);
        var levels = member.Area.Floor.Bounty(member.Hero.Id, quest.Coins, quest.Experience);
        SaveWorld();
        _store.Save(member.Session);
        var levelUp = levels > 0 ? " You feel stronger!" : "";
        return (true, $"Task done: {quest.Title}. +{quest.Coins} coins, +{quest.Experience} XP.{levelUp}");
    });

    private List<LiveQuestView> QuestViews(Member member)
    {
        var views = new List<LiveQuestView>();

        foreach (var saved in _world.QuestsOf(member.Session.Id).Where(saved => !saved.Done))
            if (OverworldQuests.Find(saved.Quest) is { } quest)
                views.Add(ViewOf(member, quest));

        if (member.IsNear(ZoneSiteKind.Merchant) && NextMerchantQuest(member) is { } offer && StateOf(member, offer) == QuestAvailable)
            views.Add(ViewOf(member, offer));

        if (SiteNear(member, ZoneSiteKind.Altar) is { } altar && OverworldQuests.AltarQuestOf(altar.Biome) is { } sacred && StateOf(member, sacred) == QuestAvailable)
            views.Add(ViewOf(member, sacred));

        return views;
    }

    private LiveQuestView ViewOf(Member member, QuestDef quest) =>
        new(
            quest.Id,
            quest.Giver.ToString(),
            quest.Title,
            quest.Objective,
            Math.Min(quest.Needed, ProgressOf(member, quest)),
            quest.Needed,
            quest.Coins,
            quest.Experience,
            StateOf(member, quest),
            GiverNear(member, quest));

    private QuestDef? NextMerchantQuest(Member member) =>
        OverworldQuests.MerchantChain.FirstOrDefault(quest => _world.QuestOf(member.Session.Id, quest.Id) is not { Done: true });

    private string? StateOf(Member member, QuestDef quest) =>
        _world.QuestOf(member.Session.Id, quest.Id) switch
        {
            null => QuestAvailable,
            { Done: true } => null,
            _ => ProgressOf(member, quest) >= quest.Needed ? QuestReady : QuestActive
        };

    private int ProgressOf(Member member, QuestDef quest) =>
        quest.Task == QuestTask.Gather
            ? Count(member.Session.Player, quest.Target)
            : _world.QuestOf(member.Session.Id, quest.Id)?.Count ?? 0;

    private bool Offers(Member member, QuestDef quest) =>
        quest.Giver switch
        {
            QuestGiver.Merchant => member.IsNear(ZoneSiteKind.Merchant) && NextMerchantQuest(member)?.Id == quest.Id,
            _ => SiteNear(member, ZoneSiteKind.Altar) is { } altar && altar.Biome == quest.Biome
        };

    private bool GiverNear(Member member, QuestDef quest) =>
        quest.Giver switch
        {
            QuestGiver.Merchant => member.IsNear(ZoneSiteKind.Merchant),
            _ => SiteNear(member, ZoneSiteKind.Altar) is { } altar && altar.Biome == quest.Biome
        };

    private void Hunted(Member slayer, string monsterId)
    {
        var advanced = false;

        foreach (var saved in _world.QuestsOf(slayer.Session.Id).Where(saved => !saved.Done))
            if (OverworldQuests.Find(saved.Quest) is { Task: QuestTask.Slay } quest && quest.Target == monsterId)
                advanced |= _world.AdvanceQuest(slayer.Session.Id, quest.Id, quest.Needed);

        if (advanced)
            slayer.Hero.Touch();
    }
}
