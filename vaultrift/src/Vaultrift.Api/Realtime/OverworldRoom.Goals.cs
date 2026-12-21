using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Realtime;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Overworld;

namespace Vaultrift.Api.Realtime;

public sealed partial class OverworldRoom
{
    public const string SurvivalChapter = "Survival";

    private static readonly IReadOnlyDictionary<string, string> ForestGoalIds = new Dictionary<string, string>
    {
        ["offering"] = "silk",
        ["relic"] = "grotto",
        ["boss"] = "troll",
        ["power"] = "stride",
    };

    private sealed record GoalDef(string Id, string Title, string Hint, Func<bool> Reached);

    private (string Chapter, List<LiveGoalView> Goals) Goals(Member member, bool hasBed)
    {
        var player = member.Session.Player;
        var pieces = _world.Zones.SelectMany(zone => zone.Pieces.Select(piece => piece.Kind)).ToList();
        bool Built(PieceKind kind) => pieces.Contains(kind.ToString());
        bool Owns(GearMaterial material) => player.Inventory.Entries.Any(entry => OverworldGear.MaterialOf(entry.Item.Id) == material);
        bool OwnsRarity(Rarity rarity) => player.Inventory.Entries.Any(entry => OverworldGear.IsOverworldGear(entry.Item.Id) && entry.Item.Rarity >= rarity);
        bool Wears(GearMaterial material, params string[] kinds) =>
            player.Equipment.Values.Any(entry => OverworldGear.MaterialOf(entry.Item.Id) == material && kinds.Contains(OverworldGear.KindOf(entry.Item.Definition)));
        bool Wields(GearMaterial material) =>
            player.Equipment.Values.Any(entry => OverworldGear.MaterialOf(entry.Item.Id) == material && entry.Item.Definition is WeaponDefinition);
        bool StandsIn(OverworldBiome biome) => member.Area.IsSurface && member.Area.Zone.Map.IsInside(Collision.TileOf(member.Hero.Position)) && member.Area.Zone.BiomeAt(Collision.TileOf(member.Hero.Position)) == biome;
        var sheltered = _world.Zones.Any(zone =>
            zone.Pieces.Count(piece => piece.Kind == nameof(PieceKind.Wall)) >= 3
            && zone.Pieces.Any(piece => piece.Kind == nameof(PieceKind.Roof))
            && zone.Pieces.Any(piece => piece.Kind == nameof(PieceKind.Door)));

        var chapters = new List<(string Title, GoalDef[] Goals)>
        {
            (SurvivalChapter,
            [
                new("wood", "Gather wood", "Hit trees: 10 wood make a workbench.", () => pieces.Count > 0 || Count(player, OverworldCraft.Wood) >= 10),
                new("bench", "Build a workbench", "Press C, pick Workbench and place it near you.", () => Built(PieceKind.Bench)),
                new("flint", "Craft flint gear", "At the workbench: flint from rocks and a little wood make a flint weapon or shield.", () => Owns(GearMaterial.Flint)),
                new("shelter", "Raise a shelter", "Three walls, a door and a roof keep the night out.", () => sheltered),
                new("bed", "Sleep in your own bed", "Build a bed inside, stand by it and press B to sleep: you come back there when you fall.", () => hasBed),
                new("fire", "Cook a meal", "Hunt an animal, light a fire and roast the meat.", () => Built(PieceKind.Fire) && (_world.IsFed(member.Session.Id) || Count(player, OverworldCraft.Roast) > 0)),
            ]),
        };

        foreach (var step in OverworldProgress.Steps)
        {
            var gear = step.Biome switch
            {
                OverworldBiome.Forest =>
                [
                    new GoalDef("pickaxe", "Craft a pickaxe", "At the workbench: wood and flint. Rocks then give copper and tin ore.", () => Count(player, OverworldCraft.Pickaxe) > 0),
                    new GoalDef("bronze", "Smelt bronze", "At the workbench: one copper ore and one tin ore make a bronze bar.", () => Count(player, OverworldCraft.BronzeBar) > 0 || Owns(GearMaterial.Bronze)),
                    new GoalDef("armour", "Wear bronze armour", "Craft a bronze helmet or chest piece and put it on.", () => Wears(GearMaterial.Bronze, "head", "body")),
                ],
                OverworldBiome.Swamp =>
                [
                    new GoalDef("swamp-iron", "Smelt iron", "Swamp rocks give iron ore to a pickaxe; two ore make an iron bar at the workbench.", () => Count(player, OverworldCraft.IronBar) > 0 || Owns(GearMaterial.Iron)),
                    new GoalDef("swamp-weapon", "Wield an iron weapon", "Craft an iron weapon at the workbench and equip it.", () => Wields(GearMaterial.Iron)),
                ],
                OverworldBiome.Snow =>
                [
                    new GoalDef("snow-steel", "Forge steel", "At the workbench: two iron ore and a lump of coal make a steel bar.", () => Count(player, OverworldCraft.SteelBar) > 0 || Owns(GearMaterial.Steel)),
                    new GoalDef("snow-armour", "Wear steel armour", "Craft a steel helmet or chest piece and put it on.", () => Wears(GearMaterial.Steel, "head", "body")),
                ],
                OverworldBiome.Castle =>
                [
                    new GoalDef("castle-epic", "Raise gear to epic", "At the workbench, offerings and bars upgrade gear: common to rare, rare to epic.", () => OwnsRarity(Rarity.Epic)),
                ],
                OverworldBiome.Desert =>
                [
                    new GoalDef("desert-volcano", "Step into the volcano", $"With the {BossName(OverworldCatalog.Of(step.Biome).AltarBossId)} beaten, the wall of fire is gone.", () => StandsIn(OverworldBiome.Volcano)),
                ],
                _ => Array.Empty<GoalDef>(),
            };

            chapters.Add(Chapter(step, player, StandsIn, gear));
        }

        foreach (var (title, goals) in chapters)
        {
            var checkedGoals = Check(member, goals);

            if (checkedGoals.Any(goal => !goal.Done) || title == chapters[^1].Title)
                return (title, checkedGoals);
        }

        return (SurvivalChapter, []);
    }

    private (string Title, GoalDef[] Goals) Chapter(OverworldStep step, Player player, Func<OverworldBiome, bool> standsIn, GoalDef[] gear)
    {
        var info = OverworldCatalog.Of(step.Biome);
        var boss = BossName(info.AltarBossId);
        var biome = step.Biome.ToString().ToLowerInvariant();
        var beaten = _world.BossesBeaten.Contains(info.AltarBossId);
        var dropper = info.OfferingMonsterId is { } monster ? $"Dropped by the {BestiaryCatalog.Get(monster).Name} of the {biome}." : $"Found in the {biome}.";
        string Id(string part) => step.Biome == OverworldBiome.Forest ? ForestGoalIds[part] : $"{biome}-{part}";

        var goals = new List<GoalDef>();

        if (step.Biome != OverworldBiome.Forest)
            goals.Add(new($"{biome}-reach", $"Reach the {biome}", $"Open the map with M and head for the {biome}.", () => beaten || standsIn(step.Biome)));

        goals.AddRange(
        [
            new(Id("offering"), $"Gather {info.Offerings} {step.Offering.Name.ToLowerInvariant()}", $"{dropper} The altar asks for {info.Offerings}.", () => beaten || Count(player, step.Offering.Id) >= info.Offerings),
            new(Id("relic"), $"Clear the {OverworldProgress.DungeonName(step.Biome)}", $"Find its entrance in the {biome} and take the {step.Relic.Name} from its boss.", () => beaten || _world.IsAwakened(step.Biome) || Count(player, step.Relic.Id) > 0),
            new(Id("boss"), $"Beat the {boss}", $"At the {biome} altar, offer the {step.Offering.Name.ToLowerInvariant()} and the {step.Relic.Name}, then fight.", () => beaten),
            new(Id("power"), $"Learn {step.PowerName}", $"Bring the {step.Trophy.Name} to a power stone. {step.PowerDescription}.", () => _world.IsUnlocked(step.Power)),
        ]);
        goals.AddRange(gear);

        return ($"The {boss}", [.. goals]);
    }

    private List<LiveGoalView> Check(Member member, IEnumerable<GoalDef> goals) =>
        goals.Select(goal => new LiveGoalView(goal.Id, goal.Title, goal.Hint, _world.GoalsOf(member.Session.Id).Contains(goal.Id) || (goal.Reached() && _world.ReachGoal(member.Session.Id, goal.Id)))).ToList();
}
