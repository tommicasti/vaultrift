namespace Vaultrift.Infrastructure.Accounts;

public sealed record TrophyDefinition(string Id, string Name, string Description, string? Counter = null, long Goal = 0);

public static class TrophyCatalog
{
    public const string FirstBlood = "first-blood";
    public const string KingSlayer = "king-slayer";
    public const string Collector = "collector";
    public const string Untouchable = "untouchable";
    public const string Unbroken = "unbroken";
    public const string CustodeNormal = "custode-normal";
    public const string CustodeHard = "custode-hard";
    public const string CustodeHardcore = "custode-hardcore";
    public const string WeaponMaster = "weapon-master";
    public const string Rich = "rich";
    public const string MonsterHunter = "monster-hunter";
    public const string BossHunter = "boss-hunter";
    public const string SharpEye = "sharp-eye";
    public const string GoodCustomer = "good-customer";
    public const string Legendary = "legendary";
    public const string NotFooled = "not-fooled";
    public const string IntoTheDepths = "into-the-depths";
    public const string Veteran = "veteran";
    public const string DragonForged = "dragon-forged";
    public const string BrothersInArms = "brothers-in-arms";

    public const string CoinsCounter = "coins";
    public const string ConqueredPrefix = "conquered:";
    public const long RichGoal = 100_000;
    public const int UnbrokenFloor = 10;
    public const string KillsCounter = "kills";
    public const string BossesCounter = "bosses";
    public const string CritsCounter = "crits";
    public const string PurchasesCounter = "purchases";
    public const string LegendariesCounter = "legendaries";
    public const string MimicsCounter = "mimics";
    public const long MonsterHunterGoal = 2_500;
    public const long BossHunterGoal = 100;
    public const long SharpEyeGoal = 1_000;
    public const long GoodCustomerGoal = 1_000;
    public const long LegendaryGoal = 100;
    public const long NotFooledGoal = 25;
    public const int VeteranLevel = 40;

    public static IReadOnlyList<TrophyDefinition> All { get; } =
    [
        new(FirstBlood, "First Blood", "Defeat your first monster."),
        new(KingSlayer, "King Slayer", "Defeat a boss."),
        new(Collector, "Collector", "Find an exotic item."),
        new(Untouchable, "Untouchable", "Clear a floor without taking any damage."),
        new(Unbroken, "Unbroken", $"Reach floor {UnbrokenFloor} without dying."),
        new(CustodeNormal, "Custode Slain", "Defeat the Custode. Reward: a dragon weapon for your class in every new game."),
        new(CustodeHard, "Custode Slain: Hard", "Defeat the Custode on Hard or Hardcore. Reward: your dragon weapon grows to its second form."),
        new(CustodeHardcore, "Custode Slain: Hardcore", "Defeat the Custode on Hardcore. Reward: your dragon weapon reaches its third form."),
        new(WeaponMaster, "Weapon Master", "Defeat the Custode with every class."),
        new(Rich, "Filthy Rich", "Collect 100,000 coins across all your heroes.", CoinsCounter, RichGoal),
        new(MonsterHunter, "Monster Hunter", "Defeat 2,500 monsters across all your heroes.", KillsCounter, MonsterHunterGoal),
        new(BossHunter, "Boss Hunter", "Defeat 100 bosses across all your heroes.", BossesCounter, BossHunterGoal),
        new(SharpEye, "Sharp Eye", "Land 1,000 critical hits across all your heroes.", CritsCounter, SharpEyeGoal),
        new(GoodCustomer, "Good Customer", "Buy 1,000 items from the merchants across all your heroes.", PurchasesCounter, GoodCustomerGoal),
        new(Legendary, "Stuff of Legends", "Find or buy 100 legendary items across all your heroes.", LegendariesCounter, LegendaryGoal),
        new(NotFooled, "Not Fooled", "Defeat 25 mimics.", MimicsCounter, NotFooledGoal),
        new(IntoTheDepths, "Into the Depths", "Reach the Custode's floor without falling once."),
        new(Veteran, "Veteran", $"Raise a hero to level {VeteranLevel}."),
        new(DragonForged, "Dragon Forged", "Reforge a dragon weapon to its third form."),
        new(BrothersInArms, "Brothers in Arms", "Defeat the Custode in a co-op world together with another hero."),
    ];

    public static TrophyDefinition Find(string id) => All.First(trophy => trophy.Id == id);
}
