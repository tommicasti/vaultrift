import { editorParts, type HeroLook, lookChoices, type LookPart, randomLook, swatches } from '../scene3d/heroHead'

interface LookEditorProps {
  look: HeroLook
  onChange: (look: HeroLook) => void
}

export function LookEditor({ look, onChange }: LookEditorProps) {
  function set(part: LookPart, value: number) {
    const count = lookChoices[part].options.length
    onChange({ ...look, [part]: (value + count) % count })
  }

  return (
    <div className="look-editor">
      {editorParts.map(part => {
        const choice = lookChoices[part]
        const colors = swatches[part]
        return (
          <div key={part} className="look-row">
            <span className="look-label">{choice.label}</span>
            {colors ? (
              <div className="look-swatches" role="radiogroup" aria-label={choice.label}>
                {colors.map((color, index) => (
                  <button
                    key={color}
                    type="button"
                    role="radio"
                    aria-checked={look[part] === index}
                    aria-label={choice.options[index]}
                    title={choice.options[index]}
                    className={look[part] === index ? 'look-swatch active' : 'look-swatch'}
                    style={{ background: part === 'outfit' && index === 0 ? 'linear-gradient(135deg, #b9ab92 50%, #6a5a4a 50%)' : color }}
                    onClick={() => set(part, index)}
                  />
                ))}
              </div>
            ) : (
              <div className="look-stepper">
                <button type="button" aria-label={`Previous ${choice.label}`} onClick={() => set(part, look[part] - 1)}>
                  ◀
                </button>
                <span>{choice.options[look[part]]}</span>
                <button type="button" aria-label={`Next ${choice.label}`} onClick={() => set(part, look[part] + 1)}>
                  ▶
                </button>
              </div>
            )}
          </div>
        )
      })}
      <button type="button" className="look-random" onClick={() => onChange(randomLook())}>
        🎲 Surprise me
      </button>
    </div>
  )
}
