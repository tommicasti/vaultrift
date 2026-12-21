using System.Collections.Concurrent;
using System.Globalization;
using System.Text;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Randomness;

namespace Vaultrift.Infrastructure.Overworld;

public enum GearMaterial
{
    Flint = 1,
    Bronze = 2,
    Iron = 3,
    Steel = 4
}

public static class OverworldGear
{
    public const string Prefix = "ow-";
    public const int MaxBonuses = 2;
    public const string LegendaryPrefix = Prefix + "legendary-";
    public const int LegendaryEdge = 3;

    private static readonly string[] Kinds = ["sword", "axe", "dagger", "spear", "bow", "shield", "head", "body", "feet"];

    private static readonly ConcurrentDictionary<string, EquipmentDefinition?> Cache = new();

    public static IReadOnlyList<string> KindIds => Kinds;

    public static bool IsOverworldGear(string id) => id.StartsWith(Prefix, StringComparison.Ordinal);

    public static int BonusesFor(Rarity rarity) => rarity switch
    {
        Rarity.Rare => 1,
        Rarity.Epic => 2,
        _ => 0
    };

    public static string KindOf(ItemDefinition definition) => definition switch
    {
        WeaponDefinition { WeaponType: WeaponType.Sword } => "sword",
        WeaponDefinition { WeaponType: WeaponType.Axe } => "axe",
        WeaponDefinition { WeaponType: WeaponType.Dagger } => "dagger",
        WeaponDefinition { WeaponType: WeaponType.Spear } => "spear",
        WeaponDefinition { WeaponType: WeaponType.Bow } => "bow",
        GearDefinition { Kind: EquipmentKind.Shield } => "shield",
        GearDefinition { Kind: EquipmentKind.Head } => "head",
        GearDefinition { Kind: EquipmentKind.Body } => "body",
        GearDefinition { Kind: EquipmentKind.Feet } => "feet",
        _ => ""
    };

    public static EquipmentDefinition Roll(GearMaterial material, string kind, Rarity rarity, IRandom random)
    {
        ArgumentNullException.ThrowIfNull(random);

        if (!Kinds.Contains(kind))
            throw new ArgumentOutOfRangeException(nameof(kind), kind, "Unknown open world gear kind.");

        var pool = BonusPool(kind, material).ToList();
        var bonuses = new List<StatModifier>();

        for (var index = 0; index < BonusesFor(rarity) && pool.Count > 0; index++)
        {
            var pick = pool[(int)Math.Min(pool.Count - 1, random.NextDouble() * pool.Count)];
            pool.Remove(pick);
            bonuses.Add(pick with { Amount = Math.Max(1, (int)Math.Round(pick.Amount * (0.7 + random.NextDouble() * 0.6))) });
        }

        return Find(IdOf(material, kind, rarity, bonuses))!;
    }

    public static string IdOf(GearMaterial material, string kind, Rarity rarity, IEnumerable<StatModifier> bonuses)
    {
        var id = new StringBuilder($"{Prefix}{material.ToString().ToLowerInvariant()}-{kind}-{rarity.ToString().ToLowerInvariant()}");

        foreach (var bonus in bonuses.OrderBy(bonus => bonus.Stat))
            id.Append('-').Append(bonus.Stat.ToString().ToLowerInvariant()).Append(bonus.Amount.ToString(CultureInfo.InvariantCulture));

        return id.ToString();
    }

    public static GearMaterial? MaterialOf(string id)
    {
        if (Find(id) is null)
            return null;

        return Enum.Parse<GearMaterial>(id[Prefix.Length..].Split('-')[0], ignoreCase: true);
    }

    public static EquipmentDefinition? Upgrade(string id, IRandom random)
    {
        ArgumentNullException.ThrowIfNull(random);

        if (Find(id) is not { } gear || gear.Rarity is not (Rarity.Common or Rarity.Rare))
            return null;

        var parts = id[Prefix.Length..].Split('-');
        var material = Enum.Parse<GearMaterial>(parts[0], ignoreCase: true);
        var kind = parts[1];
        var bonuses = parts.Skip(3).Select(ParseBonus).ToList();
        var pool = BonusPool(kind, material).Where(candidate => bonuses.All(bonus => bonus.Stat != candidate.Stat)).ToList();

        if (pool.Count == 0)
            return null;

        var pick = pool[(int)Math.Min(pool.Count - 1, random.NextDouble() * pool.Count)];
        bonuses.Add(pick with { Amount = Math.Max(1, (int)Math.Round(pick.Amount * (0.7 + random.NextDouble() * 0.6))) });
        return Find(IdOf(material, kind, gear.Rarity == Rarity.Common ? Rarity.Rare : Rarity.Epic, bonuses));
    }

    private static StatModifier ParseBonus(string part)
    {
        var split = part.IndexOfAny("0123456789".ToCharArray());
        return new StatModifier(Enum.Parse<StatType>(part[..split], ignoreCase: true), int.Parse(part[split..], CultureInfo.InvariantCulture));
    }

    public static EquipmentDefinition? Find(string id)
    {
        ArgumentNullException.ThrowIfNull(id);

        if (!IsOverworldGear(id))
            return null;

        return Cache.GetOrAdd(id, key => key.StartsWith(LegendaryPrefix, StringComparison.Ordinal) ? ParseLegendary(key) : Parse(key));
    }

    public static string AttunedId(GearMaterial material, string legendaryId) =>
        $"{LegendaryPrefix}{material.ToString().ToLowerInvariant()}-{legendaryId}";

    public static EquipmentDefinition? Attune(EquipmentDefinition legendary, GearMaterial material)
    {
        ArgumentNullException.ThrowIfNull(legendary);
        return legendary.Rarity == Rarity.Legendary && KindOf(legendary).Length > 0 ? Find(AttunedId(material, legendary.Id)) : null;
    }

    private static EquipmentDefinition? ParseLegendary(string id)
    {
        var rest = id[LegendaryPrefix.Length..];
        var split = rest.IndexOf('-', StringComparison.Ordinal);

        if (split <= 0 || !Enum.TryParse<GearMaterial>(rest[..split], ignoreCase: true, out var material) || !Enum.IsDefined(material))
            return null;

        if (Content.ItemCatalog.All.FirstOrDefault(item => item.Id == rest[(split + 1)..]) is not EquipmentDefinition { Rarity: Rarity.Legendary } legendary)
            return null;

        var kind = KindOf(legendary);

        if (kind.Length == 0)
            return null;

        var core = BaseOf(kind, material).ToList();
        var coreStats = core.Select(modifier => modifier.Stat).ToHashSet();
        var modifiers = core.Select(modifier => modifier with { Amount = modifier.Amount + LegendaryEdge })
            .Concat(legendary.Modifiers.Where(modifier => !coreStats.Contains(modifier.Stat)))
            .ToList();
        var description = $"{legendary.Description} Tempered with {MaterialName(material, kind).ToLowerInvariant()} from the open world.";

        return legendary switch
        {
            WeaponDefinition weapon => weapon with { Id = id, Modifiers = modifiers, Description = description },
            GearDefinition gear => gear with { Id = id, Modifiers = modifiers, Description = description },
            _ => null
        };
    }

    private static EquipmentDefinition? Parse(string id)
    {
        var parts = id[Prefix.Length..].Split('-');

        if (parts.Length < 3 || parts.Length > 3 + MaxBonuses)
            return null;

        if (!Enum.TryParse<GearMaterial>(parts[0], ignoreCase: true, out var material) || !Enum.IsDefined(material))
            return null;

        var kind = parts[1];

        if (!Kinds.Contains(kind))
            return null;

        if (!Enum.TryParse<Rarity>(parts[2], ignoreCase: true, out var rarity) || rarity is not (Rarity.Common or Rarity.Rare or Rarity.Epic))
            return null;

        var bonuses = new List<StatModifier>();

        foreach (var part in parts.Skip(3))
        {
            var split = part.IndexOfAny("0123456789".ToCharArray());

            if (split <= 0 || !Enum.TryParse<StatType>(part[..split], ignoreCase: true, out var stat)
                || !int.TryParse(part[split..], NumberStyles.None, CultureInfo.InvariantCulture, out var amount) || amount <= 0 || amount > 50)
                return null;

            bonuses.Add(new StatModifier(stat, amount));
        }

        if (bonuses.Count != BonusesFor(rarity) || id != IdOf(material, kind, rarity, bonuses))
            return null;

        var modifiers = Merge(BaseOf(kind, material).Concat(bonuses));
        var name = $"{MaterialName(material, kind)} {KindName(kind)}";
        var tier = (int)material;

        return kind switch
        {
            "sword" => new WeaponDefinition(id, name, rarity, WeaponType.Sword, modifiers, Describe(tier)),
            "axe" => new WeaponDefinition(id, name, rarity, WeaponType.Axe, modifiers, Describe(tier)),
            "dagger" => new WeaponDefinition(id, name, rarity, WeaponType.Dagger, modifiers, Describe(tier)),
            "spear" => new WeaponDefinition(id, name, rarity, WeaponType.Spear, modifiers, Describe(tier)),
            "bow" => new WeaponDefinition(id, name, rarity, WeaponType.Bow, modifiers, Describe(tier)),
            "shield" => new GearDefinition(id, name, rarity, EquipmentKind.Shield, modifiers, Describe(tier)),
            "head" => new GearDefinition(id, name, rarity, EquipmentKind.Head, modifiers, Describe(tier)),
            "body" => new GearDefinition(id, name, rarity, EquipmentKind.Body, modifiers, Describe(tier)),
            _ => new GearDefinition(id, name, rarity, EquipmentKind.Feet, modifiers, Describe(tier))
        };
    }

    private static string Describe(int tier) => $"Tier {tier} gear from the open world.";

    private static IReadOnlyList<StatModifier> Merge(IEnumerable<StatModifier> modifiers) =>
        modifiers.GroupBy(modifier => modifier.Stat).Select(group => new StatModifier(group.Key, group.Sum(modifier => modifier.Amount))).ToList();

    public static IEnumerable<StatModifier> BaseOf(string kind, GearMaterial material)
    {
        var tier = (int)material;

        return kind switch
        {
            "sword" => [new(StatType.Attack, 1 + 2 * tier)],
            "axe" => [new(StatType.Attack, 2 + 2 * tier)],
            "dagger" => [new(StatType.Attack, 2 * tier), new(StatType.Critical, 3)],
            "spear" => [new(StatType.Attack, 2 + 2 * tier)],
            "bow" => [new(StatType.Attack, 1 + 2 * tier)],
            "shield" => [new(StatType.Defense, tier), new(StatType.Block, 6 + 2 * tier)],
            "head" => [new(StatType.Defense, tier)],
            "body" => [new(StatType.Defense, tier + 1)],
            _ => [new(StatType.Defense, Math.Max(1, tier - 1)), new(StatType.Evasion, tier)]
        };
    }

    private static IEnumerable<StatModifier> BonusPool(string kind, GearMaterial material)
    {
        var tier = (int)material;

        return kind switch
        {
            "sword" or "axe" or "dagger" or "spear" or "bow" =>
            [
                new(StatType.Attack, tier),
                new(StatType.Critical, 2 + tier),
                new(StatType.AttackSpeed, 2 + tier),
                new(StatType.Evasion, 1 + tier)
            ],
            "shield" => [new(StatType.Defense, tier), new(StatType.Block, 2 + 2 * tier), new(StatType.Evasion, 1 + tier)],
            _ => [new(StatType.Defense, tier), new(StatType.Evasion, 1 + tier), new(StatType.Mana, 2 * tier), new(StatType.Critical, 1 + tier)]
        };
    }

    private static string MaterialName(GearMaterial material, string kind)
    {
        var armor = kind is "head" or "body" or "feet";

        return material switch
        {
            GearMaterial.Flint => armor ? "Hide" : kind == "bow" ? "Ashwood" : "Flint",
            GearMaterial.Bronze => kind == "bow" ? "Horn" : "Bronze",
            GearMaterial.Iron => kind == "bow" ? "Yew" : "Iron",
            _ => kind == "bow" ? "Steelbound" : "Steel"
        };
    }

    private static string KindName(string kind) => kind switch
    {
        "sword" => "Sword",
        "axe" => "Axe",
        "dagger" => "Dagger",
        "spear" => "Spear",
        "bow" => "Bow",
        "shield" => "Shield",
        "head" => "Helm",
        "body" => "Armor",
        _ => "Boots"
    };
}
