using Vaultrift.Engine.Items;

namespace Vaultrift.Infrastructure.Vault;

public interface IVaultSaver
{
    void Save(HeroSession hero);

    void Save(WorldSession world);

    void Lose(WorldSession world);

    void Keep(Guid accountId, ItemInstance item);

    IReadOnlyList<(ItemInstance Item, int Quantity)> Deposit(Guid accountId);

    bool Reforge(Guid accountId, string itemId, ItemInstance replacement);
}
