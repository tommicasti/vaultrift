using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Engine.Randomness;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Content;

namespace Vaultrift.Infrastructure.Overworld;

public enum ResourceNode
{
    None,
    Tree,
    Rock
}

public enum PieceKind
{
    Floor,
    Wall,
    Door,
    Roof,
    Bed,
    Chest,
    Fire,
    Bench,
    Locker,
    Rack,
    Planter
}

public enum PieceLayer
{
    Ground,
    Solid,
    Top
}

public enum CraftStation
{
    Bench,
    Fire,
    Rack
}

public sealed record Cost(string ItemId, int Quantity);

public sealed record Recipe(string Id, string ItemId, int Quantity, IReadOnlyList<Cost> Costs, string? RequiredBoss, CraftStation Station = CraftStation.Bench);

public sealed record PieceInfo(PieceKind Kind, string Name, IReadOnlyList<Cost> Costs)
{
    public PieceLayer Layer => Kind switch
    {
        PieceKind.Floor => PieceLayer.Ground,
        PieceKind.Roof => PieceLayer.Top,
        _ => PieceLayer.Solid
    };

    public TileType? Tile => Kind switch
    {
        PieceKind.Floor or PieceKind.Roof => null,
        PieceKind.Door => TileType.Door,
        _ => TileType.Structure
    };
}

public sealed record Harvest(string ItemId, int Quantity);

public static class OverworldCraft
{
    public const string Wood = "res-wood";
    public const string Stone = "res-stone";
    public const string Flint = "res-flint";
    public const string CopperOre = "res-copper-ore";
    public const string TinOre = "res-tin-ore";
    public const string IronOre = "res-iron-ore";
    public const string Coal = "res-coal";
    public const string BronzeBar = "res-bronze-bar";
    public const string IronBar = "res-iron-bar";
    public const string SteelBar = "res-steel-bar";
    public const string RawMeat = "res-raw-meat";
    public const string Berries = "food-berries";
    public const double BerryChance = 0.3;
    public const string Roast = "food-roast";
    public const string Rotten = "res-rotten-food";
    public const string DriedMeat = "food-dried-meat";
    public const int GrowSeconds = 10 * 60;
    public const int PlantCost = 2;
    public const int PlanterYield = 5;
    public const string Pickaxe = "tool-pickaxe";

    public const int BuildRadius = 10;
    public const int BuildReach = 4;
    public const int ChestCapacity = 12;
    public const int RegrowSeconds = 30 * 60;
    public const int FedSeconds = 10 * 60;
    public const int HungryAfter = 30 * 60;
    public const int StarvingAfter = 50 * 60;
    public const int WarmthRadius = 5;
    public const double FlintChance = 0.35;
    public const double MeatChance = 0.15;

    public static IReadOnlyDictionary<string, int> ShelfLife { get; } = new Dictionary<string, int>(StringComparer.Ordinal)
    {
        [RawMeat] = 15 * 60,
        [Berries] = 25 * 60,
        [Roast] = 45 * 60,
    };

    public static IReadOnlyList<MaterialDefinition> Items { get; } =
    [
        Resource(Wood, "Wood", "From trees. Builds almost everything."),
        Resource(Stone, "Stone", "From rocks. Fires and foundations."),
        Resource(Flint, "Flint", "Sometimes found when breaking rocks. Edges for the first tools."),
        Resource(CopperOre, "Copper Ore", "Forest rocks give it to a pickaxe."),
        Resource(TinOre, "Tin Ore", "Forest rocks give it to a pickaxe."),
        Resource(IronOre, "Iron Ore", "Rocks of the swamp and beyond give it to a pickaxe."),
        Resource(Coal, "Coal", "Black rock from the castle, desert and volcano. Steel needs it."),
        Resource(BronzeBar, "Bronze Bar", "Copper and tin, worked at the bench.", Rarity.Rare),
        Resource(IronBar, "Iron Bar", "Iron ore, worked at the bench.", Rarity.Rare),
        Resource(SteelBar, "Steel Bar", "Iron ore and coal, worked at the bench.", Rarity.Epic),
        new MaterialDefinition(RawMeat, "Raw Meat", Rarity.Common, MaterialKind.Food, "Eat it to stop the hunger, or cook it at a fire for a real meal. Goes bad after 15 minutes in a backpack."),
        new MaterialDefinition(Berries, "Berries", Rarity.Common, MaterialKind.Food, "A handful from the forest. Takes the edge off hunger. Goes bad after 25 minutes in a backpack."),
        new MaterialDefinition(Roast, "Roast Meat", Rarity.Rare, MaterialKind.Food, "Well fed for 10 minutes: 10% less damage and slow healing. Goes bad after 45 minutes in a backpack."),
        new MaterialDefinition(DriedMeat, "Dried Meat", Rarity.Common, MaterialKind.Food, "Raw meat dried on a rack. As filling as raw meat, and it never goes bad."),
        new MaterialDefinition(Rotten, "Rotten Food", Rarity.Common, MaterialKind.Resource, "Food left too long in a backpack. Good for nothing: throw it away. Food kept in a chest does not go bad."),
        new MaterialDefinition(Pickaxe, "Pickaxe", Rarity.Rare, MaterialKind.Tool, "Keep it in your backpack: rocks give ore.")
    ];

    public static IReadOnlyList<PieceInfo> Pieces { get; } =
    [
        new(PieceKind.Floor, "Floor", [new(Wood, 2)]),
        new(PieceKind.Wall, "Wall", [new(Wood, 4)]),
        new(PieceKind.Door, "Door", [new(Wood, 4)]),
        new(PieceKind.Roof, "Roof", [new(Wood, 3)]),
        new(PieceKind.Bed, "Bed", [new(Wood, 6)]),
        new(PieceKind.Chest, "Chest", [new(Wood, 6)]),
        new(PieceKind.Fire, "Fire", [new(Stone, 3), new(Wood, 2)]),
        new(PieceKind.Bench, "Workbench", [new(Wood, 10)]),
        new(PieceKind.Locker, "Personal Chest", [new(Wood, 6), new(Stone, 2)]),
        new(PieceKind.Rack, "Drying Rack", [new(Wood, 6)]),
        new(PieceKind.Planter, "Planter", [new(Wood, 3), new(Stone, 2)])
    ];

    public static IReadOnlyList<Recipe> Recipes { get; } = BuildRecipes();

    public static MaterialDefinition? FindItem(string id) => Items.FirstOrDefault(item => item.Id == id);

    public static PieceInfo PieceOf(PieceKind kind) => Pieces.First(piece => piece.Kind == kind);

    public static Recipe? RecipeOf(string id) => Recipes.FirstOrDefault(recipe => recipe.Id == id);

    public static string? BossFor(GearMaterial material) => material switch
    {
        GearMaterial.Flint => null,
        GearMaterial.Bronze => "troll",
        GearMaterial.Iron => "spider-queen",
        _ => "frost-yeti"
    };

    public static string BarOf(GearMaterial material) => material switch
    {
        GearMaterial.Flint => Flint,
        GearMaterial.Bronze => BronzeBar,
        GearMaterial.Iron => IronBar,
        _ => SteelBar
    };

    public static string UpgradeOfferingOf(GearMaterial material) => material switch
    {
        GearMaterial.Flint or GearMaterial.Bronze => OverworldProgress.StepOf(OverworldBiome.Forest)!.Offering.Id,
        GearMaterial.Iron => OverworldProgress.StepOf(OverworldBiome.Swamp)!.Offering.Id,
        _ => OverworldProgress.StepOf(OverworldBiome.Castle)!.Offering.Id
    };

    public static IReadOnlyList<Cost>? UpgradeCost(ItemDefinition item)
    {
        if (OverworldGear.MaterialOf(item.Id) is not { } material || item.Rarity is not (Rarity.Common or Rarity.Rare))
            return null;

        var step = item.Rarity == Rarity.Common ? 1 : 2;
        return [new(UpgradeOfferingOf(material), 3 * step), new(BarOf(material), step)];
    }

    public static ResourceNode NodeAt(ulong seed, OverworldBiome biome, int worldX, int worldY)
    {
        var trees = biome switch
        {
            OverworldBiome.Forest => 0.75,
            OverworldBiome.Swamp => 0.7,
            OverworldBiome.Snow => 0.65,
            OverworldBiome.Castle => 0.1,
            OverworldBiome.Desert => 0.2,
            _ => 0.0
        };

        return WorldNoise.Hash(seed, worldX, worldY, 131) < trees ? ResourceNode.Tree : ResourceNode.Rock;
    }

    public static IReadOnlyList<Harvest> HarvestOf(ResourceNode node, OverworldBiome biome, bool pickaxe, IRandom random)
    {
        ArgumentNullException.ThrowIfNull(random);

        if (node == ResourceNode.Tree)
            return biome is OverworldBiome.Forest or OverworldBiome.Swamp && random.NextDouble() < BerryChance
                ? [new(Wood, random.Next(2, 4)), new(Berries, random.Next(1, 3))]
                : [new(Wood, random.Next(2, 4))];

        var harvest = new List<Harvest> { new(Stone, 2) };

        if (random.NextDouble() < FlintChance)
            harvest.Add(new(Flint, 1));

        if (!pickaxe)
            return harvest;

        switch (biome)
        {
            case OverworldBiome.Forest:
                harvest.Add(new(random.NextDouble() < 0.5 ? CopperOre : TinOre, random.Next(1, 3)));
                break;
            case OverworldBiome.Swamp or OverworldBiome.Snow:
                harvest.Add(new(IronOre, random.Next(1, 3)));
                break;
            default:
                harvest.Add(new(IronOre, 1));
                harvest.Add(new(Coal, 1));
                break;
        }

        return harvest;
    }

    private static List<Recipe> BuildRecipes()
    {
        var recipes = new List<Recipe>
        {
            new("pickaxe", Pickaxe, 1, [new(Wood, 3), new(Flint, 4)], "troll"),
            new("bronze-bar", BronzeBar, 1, [new(CopperOre, 1), new(TinOre, 1)], "troll"),
            new("iron-bar", IronBar, 1, [new(IronOre, 2)], "spider-queen"),
            new("steel-bar", SteelBar, 1, [new(IronOre, 2), new(Coal, 1)], "frost-yeti"),
            new("lantern-bronze", ItemCatalog.LanternBronze, 1, [new(BronzeBar, 2), new(Wood, 1)], "troll"),
            new("roast", Roast, 1, [new(RawMeat, 1)], null, CraftStation.Fire),
            new("dried-meat", DriedMeat, 1, [new(RawMeat, 2)], null, CraftStation.Rack)
        };

        foreach (var material in Enum.GetValues<GearMaterial>())
        {
            foreach (var kind in OverworldGear.KindIds)
            {
                var bar = BarOf(material);
                var (bars, wood) = kind switch
                {
                    "sword" => (3, 2),
                    "axe" => (3, 3),
                    "dagger" => (2, 1),
                    "spear" => (2, 4),
                    "bow" => (2, 5),
                    "shield" => (2, 3),
                    "head" => (3, 0),
                    "body" => (5, 0),
                    _ => (2, 0)
                };
                var costs = new List<Cost> { new(bar, bars) };

                if (wood > 0)
                    costs.Add(new(Wood, wood));

                recipes.Add(new($"{material.ToString().ToLowerInvariant()}-{kind}", OverworldGear.IdOf(material, kind, Rarity.Common, []), 1, costs, BossFor(material)));
            }
        }

        return recipes;
    }

    private static MaterialDefinition Resource(string id, string name, string description, Rarity rarity = Rarity.Common) =>
        new(id, name, rarity, MaterialKind.Resource, description);
}
