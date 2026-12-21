import { useMemo } from 'react'
import type { LivePiece, PieceKind } from '../realtime/types'
import { useKit } from './kit'
import { cell, modelUrls } from './models'
import { toonRamp } from './paintedMaterials'
import { Glow, Piece } from './Scene3D'

const wood = '#8a5a32'
const darkWood = '#5e3b1f'
const plank = '#a8774a'
const wallHeight = 2.6

interface BuildingsProps {
  pieces: LivePiece[]
  hideRoofs: boolean
}

export function Buildings({ pieces, hideRoofs }: BuildingsProps) {
  const dungeon = useKit(modelUrls.dungeon)

  return (
    <>
      {pieces.map(piece => (
        <group
          key={`${piece.kind}-${piece.x}-${piece.y}`}
          position={[piece.x * cell, 0, piece.y * cell]}
          rotation={[0, (-piece.rotation * Math.PI) / 2, 0]}
          visible={!(hideRoofs && piece.kind === 'Roof')}
        >
          {piece.kind === 'Chest' || piece.kind === 'Locker' ? <Piece piece={dungeon.chest} x={0} y={0} scale={1.4} /> : <PieceModel kind={piece.kind} growth={piece.growth} />}
          {piece.kind === 'Locker' && <Padlock />}
          {piece.kind === 'Fire' && <Glow x={0} y={0} color="#ff9a3a" height={0.4} />}
        </group>
      ))}
    </>
  )
}

function Padlock() {
  return (
    <group position={[0, 0.55, cell * 0.36]}>
      <mesh castShadow>
        <boxGeometry args={[0.34, 0.3, 0.12]} />
        <meshStandardMaterial color="#d8b04a" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.14, 0]}>
        <torusGeometry args={[0.1, 0.035, 6, 12, Math.PI]} />
        <meshStandardMaterial color="#9a9aa4" metalness={0.7} roughness={0.3} />
      </mesh>
    </group>
  )
}

export function PieceModel({ kind, ghost, growth }: { kind: PieceKind; ghost?: string; growth?: number | null }) {
  const material = useMemo(
    () => (color: string) =>
      ghost ? <meshBasicMaterial color={ghost} transparent opacity={0.45} depthWrite={false} /> : <meshToonMaterial color={color} gradientMap={toonRamp()} />,
    [ghost],
  )

  switch (kind) {
    case 'Floor':
      return (
        <mesh position={[0, 0.05, 0]} receiveShadow>
          <boxGeometry args={[cell, 0.1, cell]} />
          {material(plank)}
        </mesh>
      )
    case 'Wall':
      return (
        <mesh position={[0, wallHeight / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[cell, wallHeight, cell * 0.35]} />
          {material(wood)}
        </mesh>
      )
    case 'Door':
      return (
        <group>
          <mesh position={[-cell * 0.42, wallHeight / 2, 0]} castShadow>
            <boxGeometry args={[cell * 0.16, wallHeight, cell * 0.35]} />
            {material(darkWood)}
          </mesh>
          <mesh position={[cell * 0.42, wallHeight / 2, 0]} castShadow>
            <boxGeometry args={[cell * 0.16, wallHeight, cell * 0.35]} />
            {material(darkWood)}
          </mesh>
          <mesh position={[0, wallHeight - 0.2, 0]} castShadow>
            <boxGeometry args={[cell, 0.4, cell * 0.35]} />
            {material(darkWood)}
          </mesh>
          <mesh position={[0, (wallHeight - 0.4) / 2, -cell * 0.05]}>
            <boxGeometry args={[cell * 0.68, wallHeight - 0.4, cell * 0.08]} />
            {material(plank)}
          </mesh>
        </group>
      )
    case 'Roof':
      return (
        <mesh position={[0, wallHeight + 0.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[cell * 0.78, 1.1, 4]} />
          {material('#7a3a2a')}
        </mesh>
      )
    case 'Bed':
      return (
        <group>
          <mesh position={[0, 0.25, 0]} castShadow>
            <boxGeometry args={[cell * 0.6, 0.3, cell * 0.95]} />
            {material(darkWood)}
          </mesh>
          <mesh position={[0, 0.45, 0.15]}>
            <boxGeometry args={[cell * 0.55, 0.12, cell * 0.6]} />
            {material('#a8322e')}
          </mesh>
          <mesh position={[0, 0.48, -0.55]}>
            <boxGeometry args={[cell * 0.45, 0.14, cell * 0.2]} />
            {material('#efe6d0')}
          </mesh>
        </group>
      )
    case 'Fire':
      return (
        <group>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.65, 0.7, 0.16, 8]} />
            {material('#6a6660')}
          </mesh>
          <mesh position={[0, 0.25, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.1, 0.1, 0.9, 6]} />
            {material(darkWood)}
          </mesh>
          <mesh position={[0, 0.5, 0]}>
            <octahedronGeometry args={[0.3]} />
            {ghost ? material('#ff8a2a') : <meshBasicMaterial color="#ff8a2a" />}
          </mesh>
        </group>
      )
    case 'Bench':
      return (
        <group scale={0.7}>
          <mesh position={[0, 0.85, 0]} castShadow>
            <boxGeometry args={[cell * 0.95, 0.15, cell * 0.6]} />
            {material(plank)}
          </mesh>
          {[-1, 1].flatMap(dx =>
            [-1, 1].map(dz => (
              <mesh key={`${dx}${dz}`} position={[dx * cell * 0.4, 0.4, dz * cell * 0.22]}>
                <boxGeometry args={[0.12, 0.8, 0.12]} />
                {material(darkWood)}
              </mesh>
            )),
          )}
          <mesh position={[cell * 0.25, 1.05, 0]}>
            <boxGeometry args={[0.5, 0.25, 0.3]} />
            {material('#7a7a84')}
          </mesh>
        </group>
      )
    case 'Rack':
      return (
        <group>
          {[-1, 1].map(side => (
            <group key={side} position={[side * cell * 0.38, 0, 0]}>
              <mesh position={[0, 0.8, -0.25]} rotation={[0.3, 0, 0]} castShadow>
                <boxGeometry args={[0.12, 1.7, 0.12]} />
                {material(darkWood)}
              </mesh>
              <mesh position={[0, 0.8, 0.25]} rotation={[-0.3, 0, 0]} castShadow>
                <boxGeometry args={[0.12, 1.7, 0.12]} />
                {material(darkWood)}
              </mesh>
            </group>
          ))}
          <mesh position={[0, 1.55, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.06, 0.06, cell * 0.85, 6]} />
            {material(wood)}
          </mesh>
          {[-0.9, -0.3, 0.3, 0.9].map(at => (
            <mesh key={at} position={[at, 1.2, 0]} castShadow>
              <boxGeometry args={[0.22, 0.6, 0.06]} />
              {material('#8a3a2a')}
            </mesh>
          ))}
        </group>
      )
    case 'Planter':
      return (
        <group>
          <mesh position={[0, 0.25, 0]} castShadow>
            <boxGeometry args={[cell * 0.85, 0.5, cell * 0.85]} />
            {material(plank)}
          </mesh>
          <mesh position={[0, 0.51, 0]}>
            <boxGeometry args={[cell * 0.75, 0.04, cell * 0.75]} />
            {material('#4a3020')}
          </mesh>
          {growth != null && (
            <group position={[0, 0.5, 0]} scale={0.25 + 0.75 * Math.min(1, growth)}>
              <mesh position={[0, 0.55, 0]} castShadow>
                <icosahedronGeometry args={[0.75, 0]} />
                {material('#3f7a34')}
              </mesh>
              {growth >= 1 &&
                [
                  [0.45, 0.85, 0.3],
                  [-0.4, 0.75, 0.35],
                  [0.1, 1.15, -0.35],
                  [-0.3, 0.95, -0.4],
                  [0.5, 0.6, -0.2],
                ].map(([x, y, z]) => (
                  <mesh key={`${x}${z}`} position={[x, y, z]}>
                    <sphereGeometry args={[0.13, 8, 6]} />
                    {material('#c8283a')}
                  </mesh>
                ))}
            </group>
          )}
        </group>
      )
    default:
      return (
        <mesh position={[0, 0.4, 0]}>
          <boxGeometry args={[cell * 0.8, 0.8, cell * 0.8]} />
          {material(wood)}
        </mesh>
      )
  }
}
