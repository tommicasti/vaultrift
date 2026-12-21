using Vaultrift.Api.Realtime;
using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Infrastructure.Accounts;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Overworld;
using Vaultrift.Infrastructure.Persistence;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Api.Tests.Realtime;

public sealed class PreservingTests
{
    private const string Connection = "probe";
    private static readonly DateTimeOffset Now = new(2026, 12, 17, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void ARackDriesMeatThatNeverGoesBad()
    {
        var (room, world, player) = Open();
        Give(player, OverworldCraft.RawMeat, 2);
        room.Advance(1);

        Assert.False(room.Craft(Connection, "dried-meat").Ok);

        room.PlaceBeside(Connection, PieceKind.Rack, 1, 0);
        room.Advance(1);
        Assert.NotNull(room.OverworldOf(Connection)!.Rack);
        Assert.True(room.Craft(Connection, "dried-meat").Ok);
        Assert.Equal(0, Count(player, OverworldCraft.RawMeat));
        Assert.Equal(1, Count(player, OverworldCraft.DriedMeat));

        world.Play(10 * 3600);
        room.Advance(1);

        Assert.Equal(1, Count(player, OverworldCraft.DriedMeat));
        Assert.False(OverworldCraft.ShelfLife.ContainsKey(OverworldCraft.DriedMeat));
    }

    [Fact]
    public void DriedMeatIsAsFillingAsRawMeat()
    {
        var (room, _, player) = Open();
        Give(player, OverworldCraft.DriedMeat, 1);
        var entry = player.Inventory.Entries.Single(item => item.Item.Id == OverworldCraft.DriedMeat);

        var eaten = room.Eat(Connection, entry.Id);

        Assert.True(eaten.Ok);
        Assert.Contains("filling", eaten.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void APlanterTurnsTwoBerriesIntoFiveOnceRipe()
    {
        var (room, world, player) = Open();
        room.PlaceBeside(Connection, PieceKind.Planter, 1, 0);
        Give(player, OverworldCraft.Berries, 1);
        room.Advance(1);

        Assert.Equal("Empty", room.OverworldOf(Connection)!.Planter!.State);
        Assert.False(room.Tend(Connection).Ok);

        Give(player, OverworldCraft.Berries, 2);
        Assert.True(room.Tend(Connection).Ok);
        Assert.Equal(1, Count(player, OverworldCraft.Berries));
        room.Advance(1);
        Assert.Equal("Growing", room.OverworldOf(Connection)!.Planter!.State);
        Assert.False(room.Tend(Connection).Ok);

        world.Play(OverworldCraft.GrowSeconds);
        room.Advance(1);
        Assert.Equal("Ripe", room.OverworldOf(Connection)!.Planter!.State);

        Assert.True(room.Tend(Connection).Ok);
        Assert.Equal(1 + OverworldCraft.PlanterYield, Count(player, OverworldCraft.Berries));
        room.Advance(1);
        Assert.Equal("Empty", room.OverworldOf(Connection)!.Planter!.State);
    }

    [Fact]
    public void APlantedPlanterIsSavedAndShowsItsGrowth()
    {
        var (room, world, player) = Open();
        room.PlaceBeside(Connection, PieceKind.Planter, 1, 0);
        Give(player, OverworldCraft.Berries, 2);
        room.Advance(1);
        Assert.True(room.Tend(Connection).Ok);

        var restored = OverworldSession.FromSave(world.Id, world.AccountId, OverworldSave.FromJson(world.ToSave().ToJson()), Now);
        var saved = restored.ToSave().Zones!.SelectMany(zone => zone.Pieces ?? []).Single(piece => piece.Kind == nameof(PieceKind.Planter));
        Assert.Equal(world.PlaySeconds, saved.Since);

        double? growth = null;
        world.Play(OverworldCraft.GrowSeconds);
        for (var tick = 0; tick < 3; tick++)
            foreach (var (_, snapshot) in room.Advance(1))
                if ((snapshot.NewFloor?.Overworld?.Pieces ?? snapshot.Pieces) is { } pieces)
                    growth = pieces.Single(piece => piece.Kind == nameof(PieceKind.Planter)).Growth;

        Assert.Equal(1, growth);
    }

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
