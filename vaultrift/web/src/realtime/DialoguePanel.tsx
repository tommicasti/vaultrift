import { useCallback, useEffect, useMemo, useState } from 'react'
import { choicesAt, isCommand, say, type DialogueChoice, type DialogueCommand, type DialogueFacts, type DialogueGraph, type QuestState } from '../game/dialogue/dialogue'
import type { LiveQuest } from './types'

interface Props {
  graph: DialogueGraph
  quest?: LiveQuest
  words?: Record<string, string | number>
  onCommand: (command: DialogueCommand, quest?: LiveQuest) => Promise<boolean>
  onClose: () => void
}

export function DialoguePanel({ graph, quest, words, onCommand, onClose }: Props) {
  const [at, setAt] = useState(graph.start)
  const [busy, setBusy] = useState(false)
  const node = graph.nodes[at]
  const state: QuestState = quest?.state ?? 'None'
  const facts: DialogueFacts = {
    quest: state,
    words: {
      ...words,
      ...(quest && { title: quest.title, objective: quest.objective, count: quest.count, needed: quest.needed, coins: quest.coins, experience: quest.experience }),
    },
  }
  const choices = useMemo(() => (node && !node.end ? choicesAt(node, { quest: state, words: {} }) : []), [node, state])

  useEffect(() => {
    if (!node || node.end) onClose()
  }, [node, onClose])

  const pick = useCallback(
    (choice: DialogueChoice) => {
      if (busy) return
      if (!isCommand(choice.do)) {
        setAt(choice.to)
        return
      }
      setBusy(true)
      onCommand(choice.do, quest)
        .then(ok => setAt(ok ? choice.to : graph.start))
        .catch(() => setAt(graph.start))
        .finally(() => setBusy(false))
    },
    [busy, onCommand, quest, graph.start],
  )

  const advance = useCallback(() => {
    if (node?.next) setAt(node.next)
  }, [node])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (node?.next && (event.key === ' ' || event.key === 'Enter')) {
        event.preventDefault()
        advance()
        return
      }
      const index = Number(event.key) - 1
      if (Number.isInteger(index) && choices[index]) pick(choices[index])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [node, choices, pick, advance, onClose])

  if (!node || node.end) return null

  return (
    <div className="shop dialogue-panel" role="dialog" aria-label={say(graph.speaker)}>
      <h2>{say(graph.speaker)}</h2>
      <p className="dialogue-line">{say(node.line ?? '', facts.words)}</p>
      {quest && quest.state === 'Available' && at !== graph.start && (
        <p className="label">
          Reward: {quest.coins} coins, {quest.experience} XP
        </p>
      )}
      {node.next ? (
        <button type="button" className="primary dialogue-next" onClick={advance}>
          Continue
        </button>
      ) : (
        <ol className="dialogue-choices">
          {choices.map((choice, index) => (
            <li key={choice.text}>
              <button type="button" disabled={busy} onClick={() => pick(choice)}>
                <kbd>{index + 1}</kbd> {say(choice.text, facts.words)}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
