namespace Vaultrift.Api.Contracts;

public sealed class OpenTurnsRequest
{
    public required Guid WorldId { get; init; }

    public required Guid HeroId { get; init; }
}
