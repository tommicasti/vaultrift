using Vaultrift.Engine.Overworld;
using Vaultrift.Infrastructure.Content;

namespace Vaultrift.Infrastructure.Overworld;

public enum QuestGiver
{
    Merchant,
    Altar
}

public enum QuestTask
{
    Slay,
    Gather
}

public sealed record QuestDef(
    string Id,
    QuestGiver Giver,
    OverworldBiome? Biome,
    QuestTask Task,
    string Target,
    int Needed,
    int Coins,
    int Experience,
    string Title)
{
    public string TargetName => Task == QuestTask.Slay ? BestiaryCatalog.Get(Target).Name : ItemCatalog.Get(Target).Name;

    public string Objective => Task == QuestTask.Slay ? $"Defeat {Needed} {TargetName}" : $"Bring {Needed} {TargetName}";
}

public static class OverworldQuests
{
    private const int AltarNeeded = 3;

    public static IReadOnlyList<QuestDef> MerchantChain { get; } =
    [
        new("merchant-firewood", QuestGiver.Merchant, null, QuestTask.Gather, OverworldCraft.Wood, 8, 40, 30, "Firewood for the road"),
        new("merchant-spiders", QuestGiver.Merchant, null, QuestTask.Slay, "spider", 5, 60, 60, "Webs on the trade path"),
        new("merchant-provisions", QuestGiver.Merchant, null, QuestTask.Gather, OverworldCraft.RawMeat, 4, 70, 60, "Provisions"),
        new("merchant-slimes", QuestGiver.Merchant, null, QuestTask.Slay, "slime", 6, 90, 90, "Sticky roads"),
        new("merchant-ore", QuestGiver.Merchant, null, QuestTask.Gather, OverworldCraft.IronOre, 5, 140, 120, "Ore for the smith"),
        new("merchant-ghosts", QuestGiver.Merchant, null, QuestTask.Slay, "ghost", 5, 180, 160, "Restless spirits")
    ];

    public static IReadOnlyList<QuestDef> AltarQuests { get; } =
        OverworldProgress.Steps
            .Select(step => step.Biome)
            .Select(biome => new QuestDef(
                $"altar-{OverworldCatalog.BiomeIdOf(biome)}",
                QuestGiver.Altar,
                biome,
                QuestTask.Slay,
                OverworldCatalog.MonstersOf(biome)[^1],
                AltarNeeded,
                40 + 30 * OverworldCatalog.Of(biome).Offerings,
                50 + 40 * OverworldCatalog.Of(biome).Offerings,
                $"Cleanse the {BiomeCatalog.Get(OverworldCatalog.BiomeIdOf(biome)).Name}"))
            .ToList();

    public static IReadOnlyList<QuestDef> All { get; } = [.. MerchantChain, .. AltarQuests];

    public static QuestDef? Find(string id) => All.FirstOrDefault(quest => quest.Id == id);

    public static QuestDef? AltarQuestOf(OverworldBiome biome) => AltarQuests.FirstOrDefault(quest => quest.Biome == biome);
}
