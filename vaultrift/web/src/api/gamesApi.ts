import type { ClassInfo, Direction, EquipmentSlot, GameState, ItemMark, StatPoint, StatsPreview, TurnResponse } from './types'

export class ApiError extends Error {
  readonly status: number
  readonly type: string | null

  constructor(status: number, type: string | null = null) {
    super(`Request failed with status ${status}`)
    this.status = status
    this.type = type
  }
}

async function problemType(response: Response): Promise<string | null> {
  try {
    const problem = (await response.json()) as { type?: unknown }
    return typeof problem.type === 'string' ? problem.type : null
  } catch {
    return null
  }
}

async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (!response.ok) {
    throw new ApiError(response.status, await problemType(response))
  }

  return (await response.json()) as T
}

export function getClasses(): Promise<ClassInfo[]> {
  return request<ClassInfo[]>('GET', '/classes')
}

export function openTurns(worldId: string, heroId: string): Promise<GameState> {
  return request<GameState>('POST', '/games', { worldId, heroId })
}

export async function leaveTurns(gameId: string): Promise<void> {
  const response = await fetch(`/api/games/${gameId}/leave`, { method: 'POST', credentials: 'same-origin' })
  if (!response.ok && response.status !== 404) throw new ApiError(response.status)
}

export function leaveTurnsOnExit(gameId: string) {
  if (typeof navigator.sendBeacon === 'function') navigator.sendBeacon(`/api/games/${gameId}/leave`)
}

export function getGame(gameId: string): Promise<GameState> {
  return request<GameState>('GET', `/games/${gameId}`)
}

export function previewEquip(gameId: string, entryId: number, hand?: EquipmentSlot): Promise<StatsPreview> {
  const query = hand ? `?hand=${hand}` : ''
  return request<StatsPreview>('GET', `/games/${gameId}/preview/${entryId}${query}`)
}

export function previewOffer(gameId: string, offerId: number, hand?: EquipmentSlot): Promise<StatsPreview> {
  const query = hand ? `?hand=${hand}` : ''
  return request<StatsPreview>('GET', `/games/${gameId}/preview-offer/${offerId}${query}`)
}

export function move(gameId: string, direction: Direction): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/move`, { direction })
}

export function face(gameId: string, direction: Direction): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/face`, { direction })
}

export function attack(gameId: string): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/attack`)
}

export function equip(gameId: string, entryId: number, hand?: EquipmentSlot): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/equip`, { entryId, hand })
}

export function activateAbility(gameId: string): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/ability`)
}

export function unequip(gameId: string, slot: EquipmentSlot): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/unequip`, { slot })
}

export function spendPoint(gameId: string, stat: StatPoint): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/stats`, { stat })
}

export function discardItem(gameId: string, entryId: number): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/discard`, { entryId })
}

export function discardJunk(gameId: string): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/discard-junk`)
}

export function markItem(gameId: string, entryId: number, mark: ItemMark): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/mark`, { entryId, mark })
}

export function consumeItem(gameId: string, entryId: number): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/use`, { entryId })
}

export function setQuickSlot(gameId: string, entryId: number, slot: number): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/quick-slot`, { entryId, slot })
}

export function consumeQuickSlot(gameId: string, slot: number): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/quick-slot/use`, { slot })
}

export function selectSpell(gameId: string, index: number): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/spell`, { index })
}

export function learnSpell(gameId: string, entryId: number, key: number): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/learn`, { entryId, key })
}
export function buyOffer(gameId: string, offerId: number): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/buy`, { offerId })
}

export function travel(gameId: string, floor: number): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/travel`, { floor })
}

export function awakenTotem(gameId: string): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/totem`)
}

export function buyBackpackUpgrade(gameId: string): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/buy-upgrade`)
}

export function sellItem(gameId: string, entryId: number): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/sell`, { entryId })
}

export function sellJunk(gameId: string): Promise<TurnResponse> {
  return request<TurnResponse>('POST', `/games/${gameId}/sell-junk`)
}
