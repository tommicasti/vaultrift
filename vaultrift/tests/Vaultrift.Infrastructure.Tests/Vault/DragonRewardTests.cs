using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Randomness;
using Vaultrift.Infrastructure.Accounts;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Persistence;
using Vaultrift.Infrastructure.Realtime;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Infrastructure.Tests.Vault;

public class DragonRewardTests
{
    private readonly Guid _account = Guid.NewGuid();
    private readonly VaultService _service = new(new MemoryVaultRepository(), new MemoryAccountRepository(), new MemorySaveRepository());

    private HeroSession Hero(string classId) => _service.CreateHero(_account, ClassCatalog.Find(classId)!, "Casti")!;

    private IReadOnlyList<DragonGrant> Win(HeroSession hero, Difficulty difficulty, ulong seed = 1) =>
        DragonReward.Grant(hero.Player, _account, hero.ClassId, difficulty, _service, new SeededRandom(seed));

    private static IEnumerable<string> Dragon(HeroSession hero) =>
        hero.Player.Equipment.Values.Concat(hero.Player.Inventory.Entries)
            .Select(entry => entry.Item.Id)
            .Where(id => ItemCatalog.DragonFamily(id) is not null);

    [Theory]
    [InlineData(Difficulty.Normal, "dragon-fangs-1")]
    [InlineData(Difficulty.Hard, "dragon-fangs-2")]
    [InlineData(Difficulty.Hardcore, "dragon-fangs-3")]
    public void TheFirstWin_ForgesTheWeaponOfTheDifficulty(Difficulty difficulty, string expected)
    {
        var rogue = Hero("rogue");

        var grant = Assert.Single(Win(rogue, difficulty));

        Assert.Equal(RewardKind.New, grant.Kind);
        Assert.Equal(expected, grant.Item.Id);
        Assert.Equal([expected], Dragon(rogue));
    }

    [Fact]
    public void WinningAgain_ReforgesTheSameWeaponInsteadOfAddingACopy()
    {
        var rogue = Hero("rogue");
        Win(rogue, Difficulty.Normal);

        var grant = Assert.Single(Win(rogue, Difficulty.Normal, seed: 2));

        Assert.Equal(RewardKind.Reforged, grant.Kind);
        Assert.Equal("dragon-fangs-2", grant.Item.Id);
        Assert.Equal(["dragon-fangs-2"], Dragon(rogue));
    }

    [Fact]
    public void OnNormal_TheWeaponStopsAtTheSecondTier_AndTheCustodeLeavesALegendaryInstead()
    {
        var rogue = Hero("rogue");
        Win(rogue, Difficulty.Normal);
        Win(rogue, Difficulty.Normal, seed: 2);

        var grant = Assert.Single(Win(rogue, Difficulty.Normal, seed: 3));

        Assert.Equal(RewardKind.Mastered, grant.Kind);
        Assert.Equal(Rarity.Legendary, grant.Item.Rarity);
        Assert.Equal(["dragon-fangs-2"], Dragon(rogue));
    }

    [Fact]
    public void OnlyHardcore_ReachesTheThirdTier()
    {
        var rogue = Hero("rogue");
        Win(rogue, Difficulty.Hard);

        Assert.Equal(RewardKind.Mastered, Assert.Single(Win(rogue, Difficulty.Hard, seed: 2)).Kind);
        Assert.Equal("dragon-fangs-3", Assert.Single(Win(rogue, Difficulty.Hardcore, seed: 3)).Item.Id);
    }

    [Fact]
    public void AnEquippedWeapon_StaysInHandAndGrowsStronger()
    {
        var rogue = Hero("rogue");
        Win(rogue, Difficulty.Normal);
        var fangs = rogue.Player.Inventory.Entries.First(entry => entry.Item.Id == "dragon-fangs-1");
        Assert.Equal(EquipResult.Equipped, rogue.Player.Equip(fangs.Id, EquipmentSlot.MainHand));
        var before = rogue.Player.CombatStats.Attack;

        Win(rogue, Difficulty.Normal, seed: 2);

        Assert.Equal("dragon-fangs-2", rogue.Player.Equipment[EquipmentSlot.MainHand].Item.Id);
        Assert.True(rogue.Player.CombatStats.Attack > before);
    }

    [Fact]
    public void AWeaponLeftInTheDeposit_IsReforgedThere()
    {
        var ranger = Hero("ranger");
        _service.Keep(_account, DragonReward.For("ranger", Difficulty.Normal, new SeededRandom(1))[0]);

        var grant = Assert.Single(Win(ranger, Difficulty.Normal));

        Assert.Equal(RewardKind.Reforged, grant.Kind);
        Assert.True(grant.Stashed);
        Assert.Equal("dragon-bow-2", Assert.Single(_service.Deposit(_account)).Item.Id);
        Assert.Empty(Dragon(ranger));
    }

    [Fact]
    public void AMagesStaff_KeepsItsElementWhenReforged()
    {
        var mage = Hero("mage");
        var staff = Assert.Single(Win(mage, Difficulty.Normal)).Item;

        var reforged = Assert.Single(Win(mage, Difficulty.Normal, seed: 9)).Item;

        Assert.Equal(staff.Id.Replace("-1-", "-2-", StringComparison.Ordinal), reforged.Id);
        Assert.Equal(staff.Element, reforged.Element);
    }

    [Fact]
    public void TheKnight_ReforgesBladeAndAegisTogether()
    {
        var knight = Hero("knight");
        Win(knight, Difficulty.Normal);

        var grants = Win(knight, Difficulty.Normal, seed: 2);

        Assert.Equal(["dragon-blade-2", "dragon-aegis-2"], grants.Select(grant => grant.Item.Id));
        Assert.All(grants, grant => Assert.Equal(RewardKind.Reforged, grant.Kind));
    }
}
