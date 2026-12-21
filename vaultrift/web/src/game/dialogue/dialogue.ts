import merchant from './merchant.json'
import altar from './altar.json'
import lines from './lines.en.json'

export type QuestState = 'None' | 'Available' | 'Active' | 'Ready'

export type DialogueCommand = 'trade' | 'accept' | 'turnIn' | 'summon'

export interface DialogueCondition {
  quest?: QuestState
}

export interface DialogueChoice {
  text: string
  to: string
  if?: DialogueCondition
  do?: string
}

export interface DialogueNode {
  line?: string
  choices?: DialogueChoice[]
  next?: string
  end?: boolean
}

export interface DialogueGraph {
  id: string
  speaker: string
  start: string
  nodes: Record<string, DialogueNode>
}

export interface DialogueFacts {
  quest: QuestState
  words: Record<string, string | number>
}

export const commands: readonly DialogueCommand[] = ['trade', 'accept', 'turnIn', 'summon']
export const questStates: readonly QuestState[] = ['None', 'Available', 'Active', 'Ready']
export const strings: Record<string, string> = lines
export const dialogues: Record<'merchant' | 'altar', DialogueGraph> = { merchant: merchant as DialogueGraph, altar: altar as DialogueGraph }

export function say(id: string, words: Record<string, string | number> = {}): string {
  const text = strings[id] ?? id
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in words ? String(words[key]) : whole))
}

export function passes(condition: DialogueCondition | undefined, facts: DialogueFacts): boolean {
  if (!condition) return true
  return condition.quest === undefined || condition.quest === facts.quest
}

export function choicesAt(node: DialogueNode, facts: DialogueFacts): DialogueChoice[] {
  return (node.choices ?? []).filter(choice => passes(choice.if, facts))
}

export function isCommand(value: string | undefined): value is DialogueCommand {
  return value !== undefined && (commands as readonly string[]).includes(value)
}

export function validateGraph(graph: DialogueGraph, table: Record<string, string> = strings): string[] {
  const problems: string[] = []
  const ids = Object.keys(graph.nodes)
  const known = (id: string) => id in graph.nodes

  if (!known(graph.start)) problems.push(`start "${graph.start}" is missing`)
  if (!(graph.speaker in table)) problems.push(`speaker "${graph.speaker}" has no text`)

  for (const id of ids) {
    const node = graph.nodes[id]
    if (node.end) continue
    if (!node.line) problems.push(`${id}: no line`)
    else if (!(node.line in table)) problems.push(`${id}: line "${node.line}" has no text`)
    if (!node.choices && !node.next) problems.push(`${id}: no way out`)
    if (node.next && !known(node.next)) problems.push(`${id}: next "${node.next}" is missing`)
    if (node.choices && !node.choices.some(choice => !choice.if)) problems.push(`${id}: every choice is gated`)
    for (const choice of node.choices ?? []) {
      if (!known(choice.to)) problems.push(`${id}: choice goes to missing "${choice.to}"`)
      if (!(choice.text in table)) problems.push(`${id}: choice text "${choice.text}" has no text`)
      if (choice.do !== undefined && !isCommand(choice.do)) problems.push(`${id}: unknown command "${choice.do}"`)
      for (const key of Object.keys(choice.if ?? {})) if (key !== 'quest') problems.push(`${id}: unknown variable "${key}"`)
      if (choice.if?.quest !== undefined && !questStates.includes(choice.if.quest)) problems.push(`${id}: unknown quest state "${choice.if.quest}"`)
    }
  }

  const reached = new Set<string>()
  const queue = known(graph.start) ? [graph.start] : []
  while (queue.length > 0) {
    const id = queue.pop()!
    if (reached.has(id)) continue
    reached.add(id)
    const node = graph.nodes[id]
    if (node.next && known(node.next)) queue.push(node.next)
    for (const choice of node.choices ?? []) if (known(choice.to)) queue.push(choice.to)
  }
  for (const id of ids) if (!reached.has(id)) problems.push(`${id}: unreachable`)

  return problems
}
