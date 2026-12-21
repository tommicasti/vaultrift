import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshToonMaterial, type Object3D, SphereGeometry } from 'three'
import { toonRamp } from './paintedMaterials'

const materials = new Map<string, MeshToonMaterial>()

function paint(color: string): MeshToonMaterial {
  const known = materials.get(color)
  if (known) return known
  const made = new MeshToonMaterial({ color, gradientMap: toonRamp() })
  materials.set(color, made)
  return made
}

function at(mesh: Mesh, x: number, y: number, z: number, turnX = 0, turnZ = 0): Mesh {
  mesh.position.set(x, y, z)
  mesh.rotation.set(turnX, 0, turnZ)
  mesh.castShadow = true
  return mesh
}

const ores: Record<string, [string, string]> = {
  'res-stone': ['#9a948c', '#9a948c'],
  'res-flint': ['#4a4652', '#8a8494'],
  'res-copper-ore': ['#7a7068', '#d8803a'],
  'res-tin-ore': ['#7a7470', '#c8d4dc'],
  'res-iron-ore': ['#6a6264', '#b85a3a'],
  'res-coal': ['#2a2628', '#4a4448'],
}

const bars: Record<string, string> = {
  'res-bronze-bar': '#c8863a',
  'res-iron-bar': '#8a8c94',
  'res-steel-bar': '#c8d0dc',
}

export function buildResource(id: string): Object3D | null {
  const model = new Group()

  if (id === 'res-wood') {
    for (const [x, z, turn] of [
      [-0.18, 0, 0.1],
      [0.18, 0.05, -0.15],
      [0, -0.05, 0.05],
    ]) {
      model.add(at(new Mesh(new CylinderGeometry(0.16, 0.16, 0.9, 10), paint('#8a5a32')), x, x === 0 ? 0.42 : 0.16, z, 0, Math.PI / 2 + turn))
    }
    return model
  }

  if (id in ores) {
    const [rock, vein] = ores[id]
    model.add(at(new Mesh(new IcosahedronGeometry(0.34, 0), paint(rock)), 0, 0.3, 0))
    if (vein !== rock)
      for (const [x, y, z] of [
        [0.2, 0.42, 0.12],
        [-0.16, 0.36, 0.2],
        [0.05, 0.55, -0.18],
      ])
        model.add(at(new Mesh(new IcosahedronGeometry(0.09, 0), paint(vein)), x, y, z))
    return model
  }

  if (id in bars) {
    model.add(at(new Mesh(new BoxGeometry(0.7, 0.18, 0.3), paint(bars[id])), 0, 0.12, 0))
    model.add(at(new Mesh(new BoxGeometry(0.7, 0.18, 0.3), paint(bars[id])), 0.08, 0.3, 0.04))
    return model
  }

  if (id === 'res-raw-meat' || id === 'food-roast' || id === 'res-rotten-food' || id === 'food-dried-meat') {
    const meat = id === 'food-roast' ? '#8a4a2a' : id === 'res-rotten-food' ? '#7a8a4a' : id === 'food-dried-meat' ? '#6a2e22' : '#d8606a'
    model.add(at(new Mesh(new SphereGeometry(0.3, 12, 10), paint(meat)), 0.12, 0.32, 0))
    model.add(at(new Mesh(new CylinderGeometry(0.06, 0.06, 0.5, 8), paint('#f0e8d8')), -0.26, 0.32, 0, 0, Math.PI / 2))
    model.add(at(new Mesh(new SphereGeometry(0.09, 8, 8), paint('#f0e8d8')), -0.52, 0.32, 0))
    return model
  }

  if (id === 'food-berries') {
    model.add(at(new Mesh(new SphereGeometry(0.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), paint('#8a5a32')), 0, 0.05, 0, Math.PI))
    for (const [x, z] of [
      [0, 0],
      [0.14, 0.08],
      [-0.13, 0.1],
      [0.06, -0.14],
      [-0.1, -0.1],
      [0.16, -0.06],
    ])
      model.add(at(new Mesh(new SphereGeometry(0.1, 8, 8), paint(x === 0 && z === 0 ? '#c83a5a' : '#6a2a8a')), x, 0.12 + (x === 0 && z === 0 ? 0.1 : 0), z))
    model.add(at(new Mesh(new SphereGeometry(0.08, 6, 4), paint('#4a8a3a')), 0.02, 0.3, 0.02))
    return model
  }

  if (id === 'tool-pickaxe') {
    model.add(at(new Mesh(new CylinderGeometry(0.05, 0.05, 1.1, 8), paint('#8a5a32')), 0, 0.12, 0, 0, Math.PI / 2))
    model.add(at(new Mesh(new BoxGeometry(0.12, 0.12, 0.8), paint('#8a8c94')), 0.5, 0.12, 0))
    return model
  }

  return null
}
