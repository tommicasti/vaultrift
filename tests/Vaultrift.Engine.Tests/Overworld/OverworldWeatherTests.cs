using Vaultrift.Engine.Overworld;

namespace Vaultrift.Engine.Tests.Overworld;

public sealed class OverworldWeatherTests
{
    private static readonly OverworldBiome[] Biomes = [OverworldBiome.Forest, OverworldBiome.Swamp, OverworldBiome.Snow, OverworldBiome.Castle, OverworldBiome.Desert, OverworldBiome.Volcano];

    [Fact]
    public void TheSameWorldAndTimeAlwaysGiveTheSameSky()
    {
        foreach (var biome in Biomes)
            for (var seconds = 0L; seconds < 20_000; seconds += 97)
                Assert.Equal(OverworldWeather.At(42, seconds, biome), OverworldWeather.At(42, seconds, biome));
    }

    [Fact]
    public void WeatherHoldsForAWholeSpell()
    {
        for (var spell = 0L; spell < 200; spell++)
        {
            var start = spell * OverworldWeather.SpellSeconds;
            var first = OverworldWeather.At(7, start, OverworldBiome.Swamp);
            Assert.Equal(first, OverworldWeather.At(7, start + OverworldWeather.SpellSeconds - 1, OverworldBiome.Swamp));
        }
    }

    [Fact]
    public void EachBiomeGetsItsOwnKindOfBadWeatherAtAboutItsOwnRate()
    {
        foreach (var biome in Biomes)
        {
            var kinds = Enumerable.Range(0, 4000).Select(spell => OverworldWeather.At(2026, spell * (long)OverworldWeather.SpellSeconds, biome)).ToList();
            Assert.Equal([WeatherKind.Clear, OverworldWeather.KindOf(biome)], kinds.Distinct().Order());
            var share = kinds.Count(kind => kind != WeatherKind.Clear) / 4000.0;
            Assert.InRange(share, OverworldWeather.ChanceOf(biome) - 0.04, OverworldWeather.ChanceOf(biome) + 0.04);
        }

        Assert.Equal(WeatherKind.Rain, OverworldWeather.KindOf(OverworldBiome.Forest));
        Assert.Equal(WeatherKind.Snow, OverworldWeather.KindOf(OverworldBiome.Snow));
        Assert.Equal(WeatherKind.Sandstorm, OverworldWeather.KindOf(OverworldBiome.Desert));
        Assert.Equal(WeatherKind.Ashfall, OverworldWeather.KindOf(OverworldBiome.Volcano));
    }

    [Fact]
    public void DifferentWorldsHaveDifferentSkies()
    {
        var first = Enumerable.Range(0, 200).Select(spell => OverworldWeather.At(1, spell * (long)OverworldWeather.SpellSeconds, OverworldBiome.Swamp));
        var second = Enumerable.Range(0, 200).Select(spell => OverworldWeather.At(2, spell * (long)OverworldWeather.SpellSeconds, OverworldBiome.Swamp));
        Assert.NotEqual(first, second);
    }

    [Fact]
    public void RainAndSnowPutOutFiresAndSandstormsShortenTheView()
    {
        Assert.True(OverworldWeather.PutsOutFires(WeatherKind.Rain));
        Assert.True(OverworldWeather.PutsOutFires(WeatherKind.Snow));
        Assert.False(OverworldWeather.PutsOutFires(WeatherKind.Sandstorm));
        Assert.False(OverworldWeather.PutsOutFires(WeatherKind.Clear));
        Assert.Equal(OverworldWeather.SandstormVision, OverworldWeather.Vision(OverworldClock.DayVision, WeatherKind.Sandstorm));
        Assert.Equal(4, OverworldWeather.Vision(4, WeatherKind.Sandstorm));
        Assert.Equal(OverworldClock.DayVision, OverworldWeather.Vision(OverworldClock.DayVision, WeatherKind.Rain));
    }

    [Fact]
    public void TheTimeLeftCountsDownToTheNextSpell()
    {
        Assert.Equal(OverworldWeather.SpellSeconds, OverworldWeather.SecondsLeft(0));
        Assert.Equal(1, OverworldWeather.SecondsLeft(OverworldWeather.SpellSeconds - 1));
        Assert.Equal(OverworldWeather.SpellSeconds, OverworldWeather.SecondsLeft(OverworldWeather.SpellSeconds));
    }
}
