using Vaultrift.Engine.Gameplay;

namespace Vaultrift.Infrastructure.Accounts;

public sealed class LiveFeats(string classId)
{
    public string ClassId { get; } = classId;

    public bool Slew { get; set; }

    public bool SlewBoss { get; set; }

    public bool FoundExotic { get; set; }

    public bool CleanFloor { get; set; }

    public int FloorReached { get; set; }

    public int Falls { get; set; }

    public long Coins { get; set; }

    public Difficulty? Conquered { get; set; }

    public int Kills { get; set; }

    public int Bosses { get; set; }

    public int Crits { get; set; }

    public int Purchases { get; set; }

    public int Legendaries { get; set; }

    public int Mimics { get; set; }

    public int Level { get; set; }

    public int DragonTier { get; set; }

    public bool ConqueredTogether { get; set; }

    public bool IsEmpty =>
        !Slew && !SlewBoss && !FoundExotic && !CleanFloor && FloorReached == 0 && Coins == 0 && Conquered is null &&
        Kills == 0 && Bosses == 0 && Crits == 0 && Purchases == 0 && Legendaries == 0 && Mimics == 0 && Level == 0 &&
        DragonTier == 0 && !ConqueredTogether;
}
