using Vaultrift.Api.Realtime;
using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Infrastructure.Accounts;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Overworld;
using Vaultrift.Infrastructure.Persistence;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Api.Tests.Realtime;

public sealed class SpoilageTests
{
    private const string Connection = "probe";
    private static readonly DateTimeOffset Now = new(2026, 12, 17, 12, 0, 0, TimeSpan.Zero);
    private static readonly int MeatLife = OverworldCraft.ShelfLife[OverworldCraft.RawMeat];

    [Fact]
    public void MeatLeftInTheBackpackGoesBadOnTime()
    {
        var (room, world, player) = Open();
        Give(player, OverworldCraft.RawMeat, 3);
        room.Advance(1);

        world.Play(MeatLife - 5);
        room.Advance(1);
        Assert.Equal(3, Count(player, OverworldCraft.RawMeat));

        world.Play(10);
        room.Advance(1);
        Assert.Equal(0, Count(player, OverworldCraft.RawMeat));
        Assert.Equal(3, Count(player, OverworldCraft.Rotten));
    }

    [Fact]
    public void FreshMeatJoiningOldMeatGoesBadWithTheOldest()
    {
        var (room, world, player) = Open();
        Give(player, OverworldCraft.RawMeat, 1);
        room.Advance(1);
        world.Play(MeatLife - 60);
        Give(player, OverworldCraft.RawMeat, 2);
        room.Advance(1);

        world.Play(61);
        room.Advance(1);

        Assert.Equal(0, Count(player, OverworldCraft.RawMeat));
        Assert.Equal(3, Count(player, OverworldCraft.Rotten));
    }

    [Fact]
    public void FoodPutAwayStartsFreshWhenTakenBack()
    {
        var (room, world, player) = Open();
        Give(player, OverworldCraft.RawMeat, 2);
        room.Advance(1);
        world.Play(MeatLife - 60);
        Take(player, OverworldCraft.RawMeat);
        room.Advance(1);

        world.Play(3600);
        Give(player, OverworldCraft.RawMeat, 2);
        room.Advance(1);
        world.Play(MeatLife - 60);
        room.Advance(1);

        Assert.Equal(2, Count(player, OverworldCraft.RawMeat));
        Assert.Equal(0, Count(player, OverworldCraft.Rotten));
    }

    [Fact]
    public void EachFoodKeepsItsOwnShelfLife()
    {
        var (room, world, player) = Open();
        Give(player, OverworldCraft.RawMeat, 1);
        Give(player, OverworldCraft.Roast, 1);
        room.Advance(1);

        world.Play(MeatLife + 1);
        room.Advance(1);

        Assert.Equal(0, Count(player, OverworldCraft.RawMeat));
        Assert.Equal(1, Count(player, OverworldCraft.Roast));
        Assert.True(OverworldCraft.ShelfLife[OverworldCraft.Roast] > OverworldCraft.ShelfLife[OverworldCraft.Berries]);
        Assert.True(OverworldCraft.ShelfLife[OverworldCraft.Berries] > MeatLife);
    }

    [Fact]
    public void RottenFoodCannotBeEaten()
    {
        var (room, world, player) = Open();
        Give(player, OverworldCraft.RawMeat, 1);
        room.Advance(1);
        world.Play(MeatLife + 1);
        room.Advance(1);
        var rotten = player.Inventory.Entries.Single(entry => entry.Item.Id == OverworldCraft.Rotten);

        var result = room.Eat(Connection, rotten.Id);

        Assert.False(result.Ok);
        Assert.Contains("gone bad", result.Message, StringComparison.Ordinal);
        Assert.Equal(1, Count(player, OverworldCraft.Rotten));
    }

    [Fact]
    public void ThePantryIsSavedWithTheWorld()
    {
        var (room, world, player) = Open();
        Give(player, OverworldCraft.Berries, 2);
        room.Advance(1);
        var hero = world.ToSave().Pantry!.Single().Hero;

        var restored = OverworldSession.FromSave(world.Id, world.AccountId, OverworldSave.FromJson(world.ToSave().ToJson()), Now);

        Assert.Equal(world.SpoilsAt(hero, OverworldCraft.Berries), restored.SpoilsAt(hero, OverworldCraft.Berries));
        Assert.NotNull(restored.SpoilsAt(hero, OverworldCraft.Berries));
    }

    [Fact]
    public void AnOldSaveWithoutPantryOrGoalsStillLoads()
    {
        var json = new OverworldSave(OverworldSave.CurrentVersion, 42, 120).ToJson();
        Assert.DoesNotContain("Pantry", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("Goals", json, StringComparison.OrdinalIgnoreCase);

        var world = OverworldSession.FromSave(Guid.NewGuid(), Guid.NewGuid(), OverworldSave.FromJson(json), Now);

        Assert.Equal(120, world.PlaySeconds);
        Assert.Null(world.SpoilsAt(Guid.NewGuid(), OverworldCraft.RawMeat));
        Assert.Empty(world.GoalsOf(Guid.NewGuid()));
    }

    private static void Give(Player player, string item, int quantity) =>
        Assert.True(player.Receive(new ItemInstance(ItemCatalog.Get(item)), quantity));

    private static void Take(Player player, string item)
    {
        foreach (var entry in player.Inventory.Entries.Where(entry => entry.Item.Id == item).ToList())
            player.Inventory.Remove(entry.Id);
    }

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
