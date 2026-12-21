using System.Globalization;
using System.Text;

namespace Vaultrift.Infrastructure.Overworld;

public static class OverworldSeed
{
    public const int MaxLength = 32;
    private const ulong OffsetBasis = 14695981039346656037UL;
    private const ulong Prime = 1099511628211UL;

    public static ulong? Parse(string? text)
    {
        var trimmed = text?.Trim();

        if (string.IsNullOrEmpty(trimmed))
            return null;

        if (trimmed.Length > MaxLength)
            trimmed = trimmed[..MaxLength];

        if (ulong.TryParse(trimmed, NumberStyles.None, CultureInfo.InvariantCulture, out var number))
            return number;

        var hash = OffsetBasis;

        foreach (var value in Encoding.UTF8.GetBytes(trimmed.ToLowerInvariant()))
        {
            hash ^= value;
            hash *= Prime;
        }

        return hash;
    }
}
