namespace Vaultrift.Engine.Gameplay;

public sealed record HeroLook(int Skin, int Hair, int HairColor, int Eyes, int Nose, int Mouth, int Beard, int Outfit, int Fringe = 0)
{
    public const int Skins = 6;
    public const int Hairs = 12;
    public const int HairColors = 12;
    public const int EyeColors = 6;
    public const int Noses = 4;
    public const int Mouths = 4;
    public const int Beards = 4;
    public const int Outfits = 8;
    public const int Fringes = 5;

    public bool IsValid =>
        Within(Skin, Skins)
        && Within(Hair, Hairs)
        && Within(HairColor, HairColors)
        && Within(Eyes, EyeColors)
        && Within(Nose, Noses)
        && Within(Mouth, Mouths)
        && Within(Beard, Beards)
        && Within(Outfit, Outfits)
        && Within(Fringe, Fringes);

    public string Code => $"{Skin}.{Hair}.{HairColor}.{Eyes}.{Nose}.{Mouth}.{Beard}.{Outfit}.{Fringe}";

    private static bool Within(int value, int count) => value >= 0 && value < count;
}
