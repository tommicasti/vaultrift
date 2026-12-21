using Vaultrift.Engine.World;

namespace Vaultrift.Engine.Overworld;

public enum ZoneSiteKind
{
    Spawn,
    Campfire,
    Bed,
    Merchant,
    Deposit,
    PowerStone,
    Altar,
    Dungeon,
    Rift,
    Bench,
    Chest,
    Locker,
    Shrine,
    Rack,
    Planter
}

public sealed record ZoneSite(ZoneSiteKind Kind, Position At, OverworldBiome Biome);
