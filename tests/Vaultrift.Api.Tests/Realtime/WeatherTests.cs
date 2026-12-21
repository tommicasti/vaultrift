using Vaultrift.Api.Realtime;
using Vaultrift.Engine.Items;
using Vaultrift.Engine.Overworld;
using Vaultrift.Infrastructure.Accounts;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Overworld;
using Vaultrift.Infrastructure.Persistence;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Api.Tests.Realtime;

public sealed class WeatherTests
{
    private const string Connection = "probe";
    private const ulong Seed = 42;
    private static readonly DateTimeOffset Now = new(2026, 12, 17, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void TheHeroIsToldTheWeatherWhereTheyStand()
    {
        var (room, world) = Open();
        var biome = BiomeUnder(world);

        for (var spell = 0; spell < 12; spell++)
        {
            room.Advance(1);
            var expected = OverworldWeather.At(Seed, world.PlaySeconds, biome);
            Assert.Equal(expected.ToString(), room.OverworldOf(Connection)!.Weather);
            world.Play(OverworldWeather.SpellSeconds);
        }
    }

    [Fact]
    public void RainPutsOutAFireWithoutARoofButNotOneUnderARoof()
    {
        var (room, world) = Open();
        WaitFor(room, world, weather => OverworldWeather.PutsOutFires(weather));
        room.PlaceBeside(Connection, PieceKind.Fire, 1, 0);
        var player = room.PlayerOf(Connection)!;
        player.Receive(new ItemInstance(ItemCatalog.Get(OverworldCraft.RawMeat)), 2);
        room.Advance(1);

        var wet = room.Craft(Connection, "roast");

        Assert.False(wet.Ok);
        Assert.Contains("roof", wet.Message, StringComparison.OrdinalIgnoreCase);
        Assert.NotNull(room.OverworldOf(Connection)!.FireOut);

        room.PlaceBeside(Connection, PieceKind.Roof, 1, 0);
        room.Advance(1);

        Assert.True(room.Craft(Connection, "roast").Ok);
        Assert.Null(room.OverworldOf(Connection)!.FireOut);
    }

    [Fact]
    public void AFireCooksWhenTheSkyIsClear()
    {
        var (room, world) = Open();
        WaitFor(room, world, weather => weather == WeatherKind.Clear);
        room.PlaceBeside(Connection, PieceKind.Fire, 1, 0);
        room.PlayerOf(Connection)!.Receive(new ItemInstance(ItemCatalog.Get(OverworldCraft.RawMeat)), 1);
        room.Advance(1);

        Assert.True(room.Craft(Connection, "roast").Ok);
    }

    private static OverworldBiome BiomeUnder(OverworldSession world)
    {
        var zone = world.ZoneAt(new ZoneCoord(OverworldRules.StartZone, OverworldRules.StartZone));
        return zone.Biome;
    }

    private static void WaitFor(OverworldRoom room, OverworldSession world, Func<WeatherKind, bool> wanted)
    {
        var biome = BiomeUnder(world);
        for (var spell = 0; spell < 200 && !wanted(OverworldWeather.At(Seed, world.PlaySeconds, biome)); spell++)
            world.Play(OverworldWeather.SpellSeconds);
        Assert.True(wanted(OverworldWeather.At(Seed, world.PlaySeconds, biome)));
        room.Advance(1);
    }

    private static (OverworldRoom Room, OverworldSession World) Open()
    {
        var vault = new VaultService(new MemoryVaultRepository(), new MemoryAccountRepository(), new MemorySaveRepository());
        var account = Guid.NewGuid();
        var world = OverworldSession.Start(Guid.NewGuid(), account, Now, Seed);
        var hero = HeroSession.Create(Guid.NewGuid(), account, ClassCatalog.Find("knight")!, "Probe", Now);
        var room = new OverworldRoom("PROBE1", Connection, world, false, vault, vault, Now);
        Assert.NotNull(room.Enter(Connection, hero, Now));
        return (room, world);
    }
}
