import { BoxGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshToonMaterial, type Object3D, SphereGeometry, TorusGeometry } from 'three'
import { toonRamp } from './paintedMaterials'

export interface HeroLook {
  skin: number
  hair: number
  hairColor: number
  eyes: number
  nose: number
  mouth: number
  beard: number
  outfit: number
  fringe: number
}

export const lookParts = ['skin', 'hair', 'hairColor', 'eyes', 'nose', 'mouth', 'beard', 'outfit', 'fringe'] as const

export const editorParts: LookPart[] = ['skin', 'hair', 'fringe', 'hairColor', 'eyes', 'nose', 'mouth', 'beard', 'outfit']

export type LookPart = (typeof lookParts)[number]

export const skinColors = ['#f6d7bd', '#eab894', '#d49a6e', '#b07448', '#7e4e2e', '#5a3620']
export const hairColors = ['#1e1612', '#4a2e1c', '#7a4a26', '#b87a3a', '#e0c070', '#c8462a', '#d8d8d8', '#4a6ad8', '#f2ece0', '#e86aa8', '#4aa86a', '#7a4ac8']
export const eyeColors = ['#3a2a1e', '#3a6ab0', '#3a8a4a', '#7a8a8a', '#8a5a2a', '#8a3ab0']
export const outfitColors = ['#ffffff', '#c8463a', '#3a6ac8', '#3a8a4a', '#d8a83a', '#7a4ab0', '#3a3a42', '#e8e0d0']

export const lookChoices: Record<LookPart, { label: string; options: string[] }> = {
  skin: { label: 'Skin', options: ['Pale', 'Light', 'Tan', 'Olive', 'Brown', 'Dark'] },
  hair: { label: 'Hair', options: ['Bald', 'Short', 'Spiky', 'Long', 'Ponytail', 'Bun', 'Mohawk', 'Curly', 'Braids', 'Pigtails', 'Afro', 'Topknot'] },
  fringe: { label: 'Fringe', options: ['None', 'Straight', 'Swept', 'Parted', 'Spiky'] },
  hairColor: { label: 'Hair colour', options: ['Black', 'Dark brown', 'Brown', 'Auburn', 'Blond', 'Red', 'Grey', 'Blue', 'White', 'Pink', 'Green', 'Violet'] },
  eyes: { label: 'Eyes', options: ['Dark', 'Blue', 'Green', 'Grey', 'Amber', 'Violet'] },
  nose: { label: 'Nose', options: ['Button', 'Long', 'Wide', 'Pointed'] },
  mouth: { label: 'Mouth', options: ['Smile', 'Calm', 'Grin', 'Smirk'] },
  beard: { label: 'Beard', options: ['None', 'Goatee', 'Full', 'Moustache'] },
  outfit: { label: 'Outfit', options: ['Classic', 'Crimson', 'Azure', 'Moss', 'Gold', 'Royal', 'Shadow', 'Ivory'] },
}

export const swatches: Partial<Record<LookPart, string[]>> = {
  skin: skinColors,
  hairColor: hairColors,
  eyes: eyeColors,
  outfit: outfitColors,
}

export const defaultLook: HeroLook = { skin: 1, hair: 1, hairColor: 2, eyes: 0, nose: 0, mouth: 0, beard: 0, outfit: 0, fringe: 0 }

export function parseLook(code: string | null | undefined): HeroLook | null {
  if (!code) return null
  const values = code.split('.').map(Number)
  if (values.length === lookParts.length - 1) values.push(0)
  if (values.length !== lookParts.length || values.some(value => !Number.isInteger(value) || value < 0)) return null
  const look = Object.fromEntries(lookParts.map((part, index) => [part, values[index]])) as unknown as HeroLook
  return lookParts.every(part => look[part] < lookChoices[part].options.length) ? look : null
}

export function lookCode(look: HeroLook): string {
  return lookParts.map(part => look[part]).join('.')
}

export function randomLook(): HeroLook {
  const look = Object.fromEntries(lookParts.map(part => [part, Math.floor(Math.random() * lookChoices[part].options.length)])) as unknown as HeroLook
  if (Math.random() < 0.6) look.beard = 0
  if (Math.random() < 0.7) look.hairColor = Math.floor(Math.random() * 7)
  return look
}

const materials = new Map<string, MeshToonMaterial>()

function paint(color: string): MeshToonMaterial {
  const known = materials.get(color)
  if (known) return known
  const made = new MeshToonMaterial({ color, gradientMap: toonRamp() })
  materials.set(color, made)
  return made
}

function put<T extends Object3D>(object: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  object.position.set(x, y, z)
  object.rotation.set(rx, ry, rz)
  object.castShadow = true
  return object
}

const centre = 0.46
const radius = 0.5

function eyes(head: Group, iris: string, hair: string) {
  for (const side of [-1, 1]) {
    const white = put(new Mesh(new SphereGeometry(0.075, 12, 10), paint('#fbf6ee')), side * 0.17, centre + 0.01, 0.45)
    white.scale.set(1, 1.25, 0.4)
    head.add(white)
    const pupil = put(new Mesh(new SphereGeometry(0.06, 10, 8), paint(iris)), side * 0.17, centre + 0.0, 0.47)
    pupil.scale.set(1, 1.25, 0.45)
    head.add(pupil)
    head.add(put(new Mesh(new SphereGeometry(0.02, 6, 6), paint('#ffffff')), side * 0.17 + 0.02, centre + 0.04, 0.5))
    head.add(put(new Mesh(new BoxGeometry(0.15, 0.035, 0.04), paint(hair)), side * 0.17, centre + 0.14, 0.45, 0, 0, side * -0.12))
  }
}

function nose(head: Group, kind: number, skin: string) {
  const shade = new Color(skin).multiplyScalar(0.9).getStyle()
  switch (kind) {
    case 1: {
      const long = put(new Mesh(new CapsuleGeometry(0.05, 0.12, 4, 8), paint(shade)), 0, centre - 0.08, 0.5, 0.5)
      head.add(long)
      break
    }
    case 2: {
      const wide = put(new Mesh(new SphereGeometry(0.06, 10, 8), paint(shade)), 0, centre - 0.1, 0.48)
      wide.scale.set(1.45, 0.8, 0.7)
      head.add(wide)
      break
    }
    case 3:
      head.add(put(new Mesh(new ConeGeometry(0.05, 0.14, 8), paint(shade)), 0, centre - 0.08, 0.52, Math.PI / 2.4))
      break
    default:
      head.add(put(new Mesh(new SphereGeometry(0.055, 10, 8), paint(shade)), 0, centre - 0.09, 0.5))
  }
}

function mouth(head: Group, kind: number) {
  const lips = paint('#6a2a24')
  switch (kind) {
    case 1:
      head.add(put(new Mesh(new BoxGeometry(0.15, 0.028, 0.03), lips), 0, centre - 0.21, 0.455))
      break
    case 2: {
      const grin = put(new Mesh(new SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), paint('#4a1a18')), 0, centre - 0.19, 0.44)
      grin.scale.set(1.2, 0.9, 0.5)
      head.add(grin)
      head.add(put(new Mesh(new BoxGeometry(0.15, 0.03, 0.03), paint('#fbf6ee')), 0, centre - 0.195, 0.465))
      break
    }
    case 3:
      head.add(put(new Mesh(new TorusGeometry(0.07, 0.016, 5, 12, Math.PI * 0.6), lips), 0.03, centre - 0.17, 0.45, 0, 0, Math.PI * 1.1))
      break
    default:
      head.add(put(new Mesh(new TorusGeometry(0.075, 0.017, 5, 12, Math.PI * 0.8), lips), 0, centre - 0.15, 0.45, 0, 0, Math.PI * 1.1))
  }
}

function cap(color: string, scale = 1.06): Mesh {
  const top = new Mesh(new SphereGeometry(radius, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), paint(color))
  top.scale.set(scale, scale, scale)
  return put(top, 0, centre + 0.02, -0.02, -0.28)
}

function hair(head: Group, kind: number, color: string) {
  if (kind === 0) return
  if (kind === 10) {
    const afro = put(new Mesh(new IcosahedronGeometry(0.66, 2), paint(color)), 0, centre + 0.2, -0.08)
    afro.scale.set(1.08, 0.95, 1)
    head.add(afro)
    return
  }
  head.add(kind === 6 || kind === 11 ? cap(new Color(color).multiplyScalar(0.6).getStyle(), 1.01) : cap(color))
  const material = paint(color)

  switch (kind) {
    case 2:
      for (let index = 0; index < 9; index++) {
        const angle = (index / 9) * Math.PI * 2
        const tilt = 0.55
        head.add(put(new Mesh(new ConeGeometry(0.1, 0.32, 6), material), Math.sin(angle) * 0.28, centre + 0.48, Math.cos(angle) * 0.24 - 0.04, Math.cos(angle) * tilt, 0, -Math.sin(angle) * tilt))
      }
      head.add(put(new Mesh(new ConeGeometry(0.11, 0.34, 6), material), 0, centre + 0.6, 0, 0.2))
      break
    case 3: {
      const back = put(new Mesh(new BoxGeometry(0.9, 0.85, 0.22), material), 0, centre - 0.2, -0.36, 0.1)
      head.add(back)
      for (const side of [-1, 1]) head.add(put(new Mesh(new CapsuleGeometry(0.1, 0.55, 4, 8), material), side * 0.47, centre - 0.25, 0.08))
      break
    }
    case 4: {
      head.add(put(new Mesh(new SphereGeometry(0.1, 8, 8), paint('#6a3a2a')), 0, centre + 0.32, -0.46))
      head.add(put(new Mesh(new CapsuleGeometry(0.11, 0.5, 4, 8), material), 0, centre + 0.02, -0.6, 0.45))
      break
    }
    case 5:
      head.add(put(new Mesh(new SphereGeometry(0.2, 12, 10), material), 0, centre + 0.48, -0.26))
      break
    case 7:
      for (let index = 0; index < 22; index++) {
        const angle = index * 2.4
        const rise = 0.15 + (index % 5) * 0.09
        const ring = Math.sqrt(Math.max(0, 1 - rise * rise)) * 0.52
        head.add(put(new Mesh(new IcosahedronGeometry(0.12, 1), material), Math.sin(angle) * ring, centre + rise * 0.55 + 0.1, Math.cos(angle) * ring * 0.9 - 0.08))
      }
      break
    case 8:
      for (const side of [-1, 1])
        for (let link = 0; link < 6; link++)
          head.add(put(new Mesh(new SphereGeometry(0.075 - link * 0.004, 8, 6), material), side * (0.4 - link * 0.012), centre - 0.05 - link * 0.12, -0.1 + link * 0.035))
      break
    case 9:
      for (const side of [-1, 1]) {
        head.add(put(new Mesh(new SphereGeometry(0.07, 8, 6), paint('#c84a6a')), side * 0.5, centre + 0.22, -0.12))
        head.add(put(new Mesh(new CapsuleGeometry(0.11, 0.32, 4, 8), material), side * 0.66, centre + 0.05, -0.14, 0, 0, side * 0.5))
      }
      break
    case 11:
      head.add(put(new Mesh(new SphereGeometry(0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.32), material), 0, centre + 0.12, -0.02, -0.15))
      head.add(put(new Mesh(new SphereGeometry(0.15, 10, 8), material), 0, centre + 0.6, -0.12))
      head.add(put(new Mesh(new TorusGeometry(0.08, 0.025, 6, 12), paint('#8a5a2a')), 0, centre + 0.5, -0.1, Math.PI / 2))
      break
    case 6: {
      for (let index = 0; index < 6; index++) {
        const along = -0.35 + index * 0.16
        head.add(put(new Mesh(new BoxGeometry(0.1, 0.26, 0.16), material), 0, centre + 0.5 * Math.cos(along * 1.4) + 0.08, Math.sin(along * 1.4) * 0.5 - 0.05, along * 1.2))
      }
      break
    }
  }
}

function fringe(head: Group, kind: number, color: string) {
  const material = paint(color)
  switch (kind) {
    case 1:
      head.add(put(new Mesh(new BoxGeometry(0.72, 0.14, 0.14), material), 0, centre + 0.27, 0.39, -0.45))
      break
    case 2:
      head.add(put(new Mesh(new BoxGeometry(0.62, 0.13, 0.14), material), 0.08, centre + 0.27, 0.4, -0.45, 0, -0.32))
      break
    case 3:
      for (const side of [-1, 1]) head.add(put(new Mesh(new BoxGeometry(0.34, 0.12, 0.13), material), side * 0.2, centre + 0.28, 0.38, -0.45, 0, side * 0.42))
      break
    case 4:
      for (const x of [-0.22, 0, 0.22]) head.add(put(new Mesh(new ConeGeometry(0.09, 0.24, 6), material), x, centre + 0.24, 0.42, Math.PI - 0.5, 0, x * 0.8))
      break
  }
}

function beard(head: Group, kind: number, color: string) {
  const material = paint(color)
  switch (kind) {
    case 1:
      head.add(put(new Mesh(new ConeGeometry(0.09, 0.2, 8), material), 0, centre - 0.33, 0.4, Math.PI - 0.3))
      break
    case 2: {
      const full = put(new Mesh(new SphereGeometry(radius, 18, 10, 0, Math.PI, Math.PI * 0.6, Math.PI * 0.32), material), 0, centre, 0.04, 0, -Math.PI / 2)
      full.scale.set(1.06, 1.12, 1.02)
      head.add(full)
      head.add(put(new Mesh(new BoxGeometry(0.11, 0.025, 0.03), paint('#4a1a18')), 0, centre - 0.22, 0.47))
      break
    }
    case 3:
      for (const side of [-1, 1]) head.add(put(new Mesh(new CapsuleGeometry(0.03, 0.12, 4, 6), material), side * 0.08, centre - 0.13, 0.47, 0, 0, side * 1.25))
      break
  }
}

export function buildHead(look: HeroLook, hatted: boolean): Group {
  const head = new Group()
  head.name = 'look-head'
  const skin = skinColors[look.skin] ?? skinColors[1]
  const hairColor = hairColors[look.hairColor] ?? hairColors[2]

  const skull = put(new Mesh(new SphereGeometry(radius, 24, 18), paint(skin)), 0, centre, 0.02)
  skull.scale.set(1.04, 0.98, 0.96)
  head.add(skull)
  for (const side of [-1, 1]) head.add(put(new Mesh(new SphereGeometry(0.09, 10, 8), paint(skin)), side * 0.5, centre - 0.02, 0))

  eyes(head, eyeColors[look.eyes] ?? eyeColors[0], hairColor)
  nose(head, look.nose, skin)
  mouth(head, look.mouth)
  if (!hatted) hair(head, look.hair, hairColor)
  if (!hatted && look.hair !== 0) fringe(head, look.fringe ?? 0, hairColor)
  beard(head, look.beard, hairColor)

  for (const side of [-1, 1]) {
    const cheek = put(new Mesh(new SphereGeometry(0.06, 8, 6), paint('#e89088')), side * 0.27, centre - 0.1, 0.4)
    cheek.scale.set(1, 0.6, 0.3)
    head.add(cheek)
  }

  head.add(put(new Mesh(new CylinderGeometry(0.16, 0.18, 0.18, 10), paint(skin)), 0, 0.02, 0))
  return head
}

export function outfitTint(look: HeroLook): string | null {
  return look.outfit === 0 ? null : (outfitColors[look.outfit] ?? null)
}
