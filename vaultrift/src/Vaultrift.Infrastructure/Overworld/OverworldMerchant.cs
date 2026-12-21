using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Randomness;
using Vaultrift.Engine.World;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Levels;

namespace Vaultrift.Infrastructure.Overworld;

public static class OverworldMerchant
{
    public const int GearOffers = 3;
    private const int RarityBoost = 5;

    public static Merchant Open(Position at, int level, IRandom random)
    {
        ArgumentNullException.ThrowIfNull(random);

        var floor = OverworldCatalog.FloorOf(level);
        var stock = new List<StockItem> { new(new ItemInstance(ItemCatalog.Get(ItemCatalog.LanternIron)), OfferKind.Unlimited) };

        for (var index = 0; index < GearOffers; index++)
            stock.Add(new StockItem(ItemRoller.Roll(RollGear(Math.Min(VaultFloors.RolledFloors, floor + RarityBoost), random), random)));

        return new Merchant(at, stock, floor);
    }

    private static ItemDefinition RollGear(int floor, IRandom random)
    {
        var roll = random.NextDouble();
        var threshold = 0.0;
        var rarity = Rarity.Common;

        foreach (var candidate in new[] { Rarity.Legendary, Rarity.Epic, Rarity.Rare })
        {
            threshold += VaultFloors.GearRarityChance(candidate, floor);

            if (roll < threshold)
            {
                rarity = candidate;
                break;
            }
        }

        return random.Pick(ItemCatalog.Equipment.Where(item => item.Rarity == rarity).ToList());
    }
}
