using Vaultrift.Engine.Items;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Infrastructure.Overworld;

public interface IOverworldSaver
{
    void Save(OverworldSession world);

    IReadOnlyList<(ItemInstance Item, int Quantity)> Deposit(Guid accountId);

    DepositResult Stash(HeroSession hero, int entryId);

    DepositResult Unstash(HeroSession hero, int index);
}
