import { describe, expect, it } from 'vitest'
import { choicesAt, dialogues, isCommand, questStates, say, validateGraph, type DialogueFacts, type DialogueGraph } from './dialogue'

const facts = (quest: DialogueFacts['quest']): DialogueFacts => ({ quest, words: {} })

describe('dialogue graphs', () => {
  it.each(Object.values(dialogues))('$id has no broken links, missing lines or dead ends', graph => {
    expect(validateGraph(graph)).toEqual([])
  })

  it.each(Object.values(dialogues))('$id can always be left, whatever the quest state', graph => {
    for (const quest of questStates) {
      const seen = new Set<string>()
      const walk = (id: string): boolean => {
        const node = graph.nodes[id]
        if (node.end) return true
        if (seen.has(id)) return false
        seen.add(id)
        const exits = node.next ? [node.next] : choicesAt(node, facts(quest)).map(choice => choice.to)
        return exits.some(walk)
      }
      expect(walk(graph.start)).toBe(true)
    }
  })

  it('offers work only when there is work and pays out only when it is ready', () => {
    const hello = dialogues.merchant.nodes[dialogues.merchant.start]
    const options = (quest: DialogueFacts['quest']) => choicesAt(hello, facts(quest)).map(choice => choice.do ?? choice.to)

    expect(options('Available')).toContain('offer')
    expect(options('Available')).not.toContain('turnIn')
    expect(options('Ready')).toContain('turnIn')
    expect(options('Active')).toContain('progress')
    expect(options('None')).toContain('news')
    for (const quest of questStates) expect(options(quest)).toContain('trade')
  })

  it('puts the quest command on the choice, never on a node the player can revisit', () => {
    for (const graph of Object.values(dialogues))
      for (const node of Object.values(graph.nodes)) expect(Object.keys(node)).not.toContain('do')
  })

  it('catches a broken graph', () => {
    const broken: DialogueGraph = {
      id: 'broken',
      speaker: 'DLG_MERCHANT_NAME',
      start: 'a',
      nodes: {
        a: { line: 'DLG_NOPE', choices: [{ text: 'DLG_OPT_BYE', to: 'b', if: { quest: 'Ready' }, do: 'explode' }] },
        lost: { line: 'DLG_MERCHANT_HELLO', next: 'a' },
      },
    }

    const problems = validateGraph(broken)

    expect(problems).toEqual(
      expect.arrayContaining([
        'a: line "DLG_NOPE" has no text',
        'a: every choice is gated',
        'a: choice goes to missing "b"',
        'a: unknown command "explode"',
        'lost: unreachable',
      ]),
    )
  })

  it('fills the blanks from the quest', () => {
    expect(say('DLG_MERCHANT_PROGRESS', { title: 'Provisions', count: 2, needed: 4 })).toBe('Provisions: 2 of 4 so far. Keep at it.')
    expect(say('DLG_MISSING')).toBe('DLG_MISSING')
    expect(isCommand('accept')).toBe(true)
    expect(isCommand('explode')).toBe(false)
  })
})
