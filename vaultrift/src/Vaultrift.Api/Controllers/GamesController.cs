using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Vaultrift.Api.Contracts;
using Vaultrift.Api.Hosting;
using Vaultrift.Api.Mapping;
using Vaultrift.Api.Turns;
using Vaultrift.Engine.Gameplay;
using Vaultrift.Engine.Items;
using Vaultrift.Infrastructure.Accounts;
using Vaultrift.Infrastructure.Content;
using Vaultrift.Infrastructure.Persistence;
using Vaultrift.Infrastructure.Realtime;
using Vaultrift.Infrastructure.Vault;

namespace Vaultrift.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/games")]
public sealed class GamesController(TurnRegistry turns, VaultService vault, TrophyService trophies, TimeProvider time, ILogger<GamesController> logger)
    : ControllerBase
{
    public static readonly TimeSpan SaveEvery = TimeSpan.FromSeconds(20);

    [HttpPost]
    public ActionResult<GameStateResponse> Open(OpenTurnsRequest request)
    {
        if (User.AccountId() is not { } accountId)
            return Unauthorized();

        var (opening, session) = turns.Open(accountId, request.WorldId, request.HeroId);

        return opening switch
        {
            TurnOpening.Opened => Show(session!),
            TurnOpening.NotTurnBased => Problem("That world is played in real time.", statusCode: StatusCodes.Status409Conflict),
            TurnOpening.HeroBusy => Problem("That hero is in a world right now.", statusCode: StatusCodes.Status409Conflict),
            TurnOpening.WorldBusy => Problem("That world is open right now.", statusCode: StatusCodes.Status409Conflict),
            _ => NotFound()
        };
    }

    [HttpGet("{id:guid}")]
    public ActionResult<GameStateResponse> Get(Guid id) => Owned(id) is { } session ? Show(session) : NotFound();

    [HttpPost("{id:guid}/leave")]
    public IActionResult Leave(Guid id)
    {
        if (User.AccountId() is not { } accountId)
            return Unauthorized();

        turns.Leave(accountId, id);
        return NoContent();
    }

    [HttpGet("{id:guid}/preview/{entryId:int}")]
    public ActionResult<StatsPreviewResponse> Preview(Guid id, int entryId, [FromQuery] EquipmentSlot? hand) =>
        Owned(id) is { } session ? Describe(session, player => player.PreviewEquip(entryId, hand, VaultContent.Instance)) : NotFound();

    [HttpGet("{id:guid}/preview-offer/{offerId:int}")]
    public ActionResult<StatsPreviewResponse> PreviewOffer(Guid id, int offerId, [FromQuery] EquipmentSlot? hand)
    {
        if (Owned(id) is not { } session)
            return NotFound();

        lock (session.Game)
        {
            return session.Game.Merchant?.Offers.FirstOrDefault(offer => offer.Id == offerId) is { } found
                ? Describe(session, player => player.PreviewItem(found.Item, hand, VaultContent.Instance))
                : new StatsPreviewResponse(EquipResult.ItemNotFound, 0, 0, 0, 0, 0, 0, 0, null);
        }
    }

    [HttpPost("{id:guid}/move")]
    public ActionResult<TurnResponse> Move(Guid id, MoveRequest request) =>
        Play(id, game => game.MovePlayer(request.Direction));

    [HttpPost("{id:guid}/face")]
    public ActionResult<TurnResponse> Face(Guid id, MoveRequest request) =>
        Play(id, game => game.Face(request.Direction));

    [HttpPost("{id:guid}/attack")]
    public ActionResult<TurnResponse> Attack(Guid id) =>
        Play(id, game => game.Attack());

    [HttpPost("{id:guid}/equip")]
    public ActionResult<TurnResponse> Equip(Guid id, EntryRequest request) =>
        Play(id, game => game.Equip(request.EntryId, request.Hand));

    [HttpPost("{id:guid}/unequip")]
    public ActionResult<TurnResponse> Unequip(Guid id, UnequipRequest request) =>
        Play(id, game => game.Unequip(request.Slot));

    [HttpPost("{id:guid}/stats")]
    public ActionResult<TurnResponse> SpendPoint(Guid id, SpendPointRequest request) =>
        Play(id, game => game.SpendPoint(request.Stat));

    [HttpPost("{id:guid}/ability")]
    public ActionResult<TurnResponse> UseAbility(Guid id) =>
        Play(id, game => game.UseAbility());

    [HttpPost("{id:guid}/discard")]
    public ActionResult<TurnResponse> Discard(Guid id, EntryRequest request) =>
        Play(id, game => game.Discard(request.EntryId));

    [HttpPost("{id:guid}/discard-junk")]
    public ActionResult<TurnResponse> DiscardJunk(Guid id) =>
        Play(id, game => game.DiscardJunk());

    [HttpPost("{id:guid}/mark")]
    public ActionResult<TurnResponse> Mark(Guid id, MarkRequest request) =>
        Play(id, game => game.Mark(request.EntryId, request.Mark));

    [HttpPost("{id:guid}/use")]
    public ActionResult<TurnResponse> Use(Guid id, EntryRequest request) =>
        Play(id, game => game.UseItem(request.EntryId));

    [HttpPost("{id:guid}/quick-slot")]
    public ActionResult<TurnResponse> AssignQuickSlot(Guid id, QuickSlotRequest request) =>
        Play(id, game => game.AssignQuickSlot(request.EntryId ?? 0, request.Slot));

    [HttpPost("{id:guid}/quick-slot/use")]
    public ActionResult<TurnResponse> UseQuickSlot(Guid id, QuickSlotRequest request) =>
        Play(id, game => game.UseQuickSlot(request.Slot));

    [HttpPost("{id:guid}/buy")]
    public ActionResult<TurnResponse> Buy(Guid id, OfferRequest request) =>
        Play(id, game => game.Buy(request.OfferId));

    [HttpPost("{id:guid}/travel")]
    public ActionResult<TurnResponse> Travel(Guid id, TravelRequest request) =>
        Play(id, game => game.Travel(request.Floor));

    [HttpPost("{id:guid}/totem")]
    public ActionResult<TurnResponse> AwakenTotem(Guid id) =>
        Play(id, game => game.AwakenTotem());

    [HttpPost("{id:guid}/buy-upgrade")]
    public ActionResult<TurnResponse> BuyBackpackUpgrade(Guid id) =>
        Play(id, game => game.BuyBackpackUpgrade());

    [HttpPost("{id:guid}/sell")]
    public ActionResult<TurnResponse> Sell(Guid id, EntryRequest request) =>
        Play(id, game => game.Sell(request.EntryId));

    [HttpPost("{id:guid}/sell-junk")]
    public ActionResult<TurnResponse> SellJunk(Guid id) =>
        Play(id, game => game.SellJunk());

    [HttpPost("{id:guid}/spell")]
    public ActionResult<TurnResponse> SelectSpell(Guid id, SpellRequest request) =>
        Play(id, game => game.SelectSpell(request.Index));

    [HttpPost("{id:guid}/learn")]
    public ActionResult<TurnResponse> LearnSpell(Guid id, LearnRequest request) =>
        Play(id, game => game.LearnSpell(request.EntryId, request.Key));

    public static LiveFeats FeatsOf(TurnSession session, IReadOnlyList<GameEvent> events, IReadOnlyCollection<int> bosses, IReadOnlyCollection<int>? mimics = null)
    {
        ArgumentNullException.ThrowIfNull(session);
        ArgumentNullException.ThrowIfNull(events);
        ArgumentNullException.ThrowIfNull(bosses);

        var game = session.Game;
        var feats = new LiveFeats(session.Hero.ClassId);

        foreach (var happened in events)
        {
            switch (happened)
            {
                case EnemyDefeated defeated:
                    feats.Slew = true;
                    feats.Kills++;
                    if (bosses.Contains(defeated.EnemyId))
                    {
                        feats.SlewBoss = true;
                        feats.Bosses++;
                    }
                    if (mimics?.Contains(defeated.EnemyId) == true)
                        feats.Mimics++;
                    break;
                case PlayerAttackedEnemy { Result.IsCritical: true }:
                    feats.Crits++;
                    break;
                case ItemBought bought:
                    feats.Purchases++;
                    feats.FoundExotic |= bought.Item.Rarity == Rarity.Exotic;
                    if (bought.Item.Rarity == Rarity.Legendary)
                        feats.Legendaries++;
                    break;
                case ItemPickedUp { Item.Rarity: Rarity.Exotic }:
                case ChestOpened { Item.Rarity: Rarity.Exotic }:
                    feats.FoundExotic = true;
                    break;
                case ItemPickedUp { Item.Rarity: Rarity.Legendary }:
                case ChestOpened { Item.Rarity: Rarity.Legendary }:
                    feats.Legendaries++;
                    break;
                case LeveledUp leveled:
                    feats.Level = Math.Max(feats.Level, leveled.Level);
                    break;
                case RewardGranted granted:
                    feats.DragonTier = Math.Max(feats.DragonTier, ItemCatalog.DragonTier(granted.Item.Id));
                    break;
                case CoinsGained gained when gained.Amount > 0:
                    feats.Coins += gained.Amount;
                    break;
                case EnemyAttackedPlayer { Result.Damage: > 0 }:
                case PlayerScorched:
                case PlayerShardHit:
                case PlayerPoisonDamaged:
                case PlayerBlownAway:
                case PlayerDefeated:
                    session.HurtOnFloor = true;
                    break;
                case FloorDescended descended:
                    feats.FloorReached = descended.Floor;
                    feats.Falls = game.Deaths;
                    feats.CleanFloor |= !session.HurtOnFloor;
                    session.HurtOnFloor = false;
                    break;
                case VaultConquered:
                    feats.Conquered = session.World.Difficulty;
                    break;
            }
        }

        return feats;
    }

    private static StatsPreviewResponse Describe(TurnSession session, Func<Player, StatsPreview> preview)
    {
        lock (session.Game)
        {
            var result = preview(session.Game.Player);

            return new StatsPreviewResponse(
                result.Result,
                result.MaxHealth,
                result.MaxMana,
                result.Attack,
                result.Defense,
                result.Evasion,
                result.Critical,
                result.Block,
                result.Resistance,
                result.AttackSpeed);
        }
    }

    private ActionResult<GameStateResponse> Show(TurnSession session)
    {
        lock (session.Game)
            return GameMapper.ToResponse(session);
    }

    private ActionResult<TurnResponse> Play(Guid id, Func<Game, TurnResult> action)
    {
        if (Owned(id) is not { } session)
            return NotFound();

        TurnResult result;
        TurnResponse response;
        LiveFeats feats;
        bool lost;
        bool important;

        lock (session.Game)
        {
            if (session.IsClosed)
                return NotFound();

            var game = session.Game;
            var wasConquered = game.IsConquered;
            var bosses = game.Enemies.Where(enemy => enemy.Kind.IsBoss).Select(enemy => enemy.Id).ToHashSet();
            var mimics = game.Enemies.Where(enemy => enemy.Kind.Id == "mimic").Select(enemy => enemy.Id).ToHashSet();
            var floor = game.FloorNumber;
            var now = time.GetUtcNow();

            result = action(game);
            session.Touch(now);

            if (game.IsConquered && !wasConquered && !session.World.IsConquered)
                result = result with { Events = [.. result.Events, .. GrantDragonWeapons(session)] };

            if (result.Events.Any(happened => happened is PlayerDefeated) && !game.IsLost)
                session.Hero.RecordFall();

            lost = game.IsLost;
            important = lost || game.FloorNumber != floor || game.IsConquered != wasConquered ||
                result.Events.Any(happened => happened is PlayerDefeated or RewardGranted) || now - session.SavedAt >= SaveEvery;
            response = GameMapper.ToResponse(session, result);
            feats = FeatsOf(session, result.Events, bosses, mimics);
        }

        if (lost)
            Lose(session);
        else if (important)
            Save(session);

        return Trophies(session, feats) is { Count: > 0 } earned
            ? response with { Trophies = [.. earned.Select(trophy => new TrophyResponse(trophy.Id, trophy.Name, trophy.Description))] }
            : response;
    }

    private IEnumerable<GameEvent> GrantDragonWeapons(TurnSession session)
    {
        return DragonReward.Grant(session.Game.Player, session.AccountId, session.Hero.ClassId, session.World.Difficulty, vault, session.World.Random)
            .Select(grant => new RewardGranted(grant.Item, grant.Stashed, grant.Kind))
            .ToList();
    }

    private TurnSession? Owned(Guid id) => User.AccountId() is { } accountId ? turns.Find(accountId, id) : null;

    private void Lose(TurnSession session)
    {
        try
        {
            turns.Forget(session);
            session.Hero.LoseEverything();
            vault.Save(session.Hero);
            vault.Lose(session.World);
        }
        catch (Exception error)
        {
            logger.LogError(error, "Could not close the lost turn-based world {WorldId}.", session.Id);
        }
    }

    private void Save(TurnSession session)
    {
        try
        {
            turns.Flush(session);
        }
        catch (Exception error)
        {
            logger.LogError(error, "Could not save the turn-based world {WorldId}.", session.Id);
        }
    }

    private IReadOnlyList<TrophyDefinition> Trophies(TurnSession session, LiveFeats feats)
    {
        try
        {
            return feats.IsEmpty ? [] : trophies.RecordLive(session.AccountId, feats);
        }
        catch (Exception error)
        {
            logger.LogError(error, "Could not record trophies for the turn-based world {WorldId}.", session.Id);
            return [];
        }
    }
}
