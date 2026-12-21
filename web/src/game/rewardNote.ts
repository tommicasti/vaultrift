export function rewardNote(kind: string | undefined, itemName: string, stashed: boolean): string {
  if (kind === 'Trophy') return stashed ? `You take the ${itemName}: your backpack is full, so it waits in the deposit.` : `You take the ${itemName}.`
  if (kind === 'Relic') return stashed ? `You claim the ${itemName}: your backpack is full, so it waits in the deposit.` : `You claim the ${itemName}.`
  if (kind === 'Reforged')
    return stashed
      ? `The Custode's fire reforges the dragon weapon in your deposit: it is now ${itemName}.`
      : `The Custode's fire reforges your dragon weapon: it is now ${itemName}.`
  if (kind === 'Mastered')
    return stashed
      ? `Your dragon weapon is already at its peak on this difficulty. The Custode leaves you ${itemName} instead: your backpack is full, so it waits in the deposit.`
      : `Your dragon weapon is already at its peak on this difficulty. The Custode leaves you ${itemName} instead.`
  return stashed
    ? `The Custode leaves you ${itemName}: your backpack is full, so it waits in the deposit.`
    : `The Custode leaves you ${itemName}.`
}
