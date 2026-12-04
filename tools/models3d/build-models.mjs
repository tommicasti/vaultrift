import { NodeIO, Document, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, dedup, quantize, resample, weld, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [PACKS, OUT] = process.argv.slice(2);
if (!PACKS || !OUT) throw new Error('Usage: node build-models.mjs <packs-folder> <output-folder> (see CREDITS.md for the folders it expects)');
const ADV = `${PACKS}/adventurers-1/addons/kaykit_character_pack_adventures`;
const HEROES = `${PACKS}/adventurers/Characters/gltf`;
const SKL = `${PACKS}/skeletons`;
const RIG = `${PACKS}/animations/Animations/gltf/Rig_Medium`;
const DUN = `${PACKS}/dungeon/addons/kaykit_dungeon_remastered/Assets/gltf`;
const QM = `${PACKS}/ultimate-monsters`;
const CM = `${PACKS}/cute-monsters`;
const FW = `${PACKS}/fantasy-weapons`;
const AM = `${PACKS}/animated-monsters`;
fs.mkdirSync(OUT, { recursive: true });

const clipSources = {
  Idle: ['General', 'Idle_A'],
  '2H_Melee_Idle': ['CombatMelee', 'Melee_2H_Idle'],
  Walking_A: ['MovementBasic', 'Walking_A'],
  Running_A: ['MovementBasic', 'Running_A'],
  '1H_Melee_Attack_Chop': ['CombatMelee', 'Melee_1H_Attack_Chop'],
  '1H_Melee_Attack_Stab': ['CombatMelee', 'Melee_1H_Attack_Stab'],
  '2H_Melee_Attack_Slice': ['CombatMelee', 'Melee_2H_Attack_Slice'],
  '2H_Melee_Attack_Chop': ['CombatMelee', 'Melee_2H_Attack_Chop'],
  '2H_Melee_Attack_Stab': ['CombatMelee', 'Melee_2H_Attack_Stab'],
  Unarmed_Idle: ['CombatMelee', 'Melee_Unarmed_Idle'],
  Unarmed_Melee_Attack_Punch_A: ['CombatMelee', 'Melee_Unarmed_Attack_Punch_A'],
  Dualwield_Melee_Attack_Stab: ['CombatMelee', 'Melee_Dualwield_Attack_Stab'],
  '2H_Ranged_Shoot': ['CombatRanged', 'Ranged_2H_Shoot'],
  '1H_Ranged_Shoot': ['CombatRanged', 'Ranged_1H_Shoot'],
  Spellcast_Shoot: ['CombatRanged', 'Ranged_Magic_Shoot'],
  Spellcast_Raise: ['CombatRanged', 'Ranged_Magic_Raise'],
  Hit_A: ['General', 'Hit_A'],
  Block_Hit: ['CombatMelee', 'Melee_Block_Hit'],
  Death_A: ['General', 'Death_A'],
  Death_A_Pose: ['General', 'Death_A_Pose'],
  Cheer: ['Simulation', 'Cheering'],
  Use_Item: ['General', 'Use_Item'],
  PickUp: ['General', 'PickUp'],
  Interact: ['General', 'Interact'],
  Idle_Combat: ['Special', 'Skeletons_Idle'],
  Walking_D_Skeletons: ['Special', 'Skeletons_Walking'],
  Skeletons_Awaken_Standing: ['Special', 'Skeletons_Awaken_Standing'],
  Skeleton_Inactive_Standing_Pose: ['Special', 'Skeletons_Inactive_Standing_Pose'],
  Taunt: ['Special', 'Skeletons_Taunt'],
  Spawn_Ground: ['General', 'Spawn_Ground'],
};

async function finish(doc, name) {
  for (const accessor of doc.getRoot().listAccessors()) if (accessor.listParents().every(p => p.propertyType === 'Root')) accessor.dispose();
  await doc.transform(dedup(), weld(), resample(), prune(), quantize({ quantizeTexcoord: 12 }), unpartition());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(`${OUT}/${name}.glb`, doc);
  console.log(name, (fs.statSync(`${OUT}/${name}.glb`).size / 1024).toFixed(0) + ' KB');
}

async function character(file, name, clips, dropMeshes) {
  const doc = await io.read(file);
  for (const anim of doc.getRoot().listAnimations()) if (!clips.includes(anim.getName())) { anim.listChannels().forEach(c => c.dispose()); anim.listSamplers().forEach(s => s.dispose()); anim.dispose(); }
  for (const node of doc.getRoot().listNodes()) {
    if (node.getMesh() && (dropMeshes === undefined || !node.getSkin() || name === 'animations') && dropMeshes(node.getName())) { node.getMesh().dispose(); node.dispose(); }
  }
  await finish(doc, name);
}

const weaponLike = n => /Sword|Shield|Axe|Mug|Spellbook|Wand|Staff|Crossbow|Knife|Throwable/.test(n);
{
  const doc = new Document();
  const scene = doc.createScene('animations');
  const sources = [...new Set(Object.values(clipSources).map(([file]) => file))];
  for (const file of sources) {
    const part = await io.read(`${RIG}/Rig_Medium_${file}.glb`);
    const wanted = new Map(Object.entries(clipSources).filter(([, [from]]) => from === file).map(([name, [, clip]]) => [clip, name]));
    for (const anim of part.getRoot().listAnimations()) {
      const source = anim.getName();
      const name = wanted.get(source);
      if (name) { anim.setName(name); wanted.delete(source); } else { anim.listChannels().forEach(c => c.dispose()); anim.listSamplers().forEach(s => s.dispose()); anim.dispose(); }
    }
    for (const name of Object.entries(clipSources).filter(([, [from]]) => from === file).map(([name]) => name))
      if (!part.getRoot().listAnimations().some(anim => anim.getName() === name)) throw new Error(`animations: ${file} has no clip for ${name}`);
    for (const node of part.getRoot().listNodes()) if (node.getMesh()) { node.getMesh().dispose(); node.setMesh(null); }
    for (const skin of part.getRoot().listSkins()) skin.dispose();
    const map = mergeDocuments(doc, part);
    const partScene = map.get(part.getRoot().listScenes()[0]);
    if (scene.listChildren().length === 0) {
      for (const child of partScene.listChildren()) scene.addChild(child);
    } else {
      const bones = new Map();
      for (const root of scene.listChildren()) root.traverse(node => bones.set(node.getName(), node));
      for (const anim of part.getRoot().listAnimations()) {
        for (const channel of map.get(anim).listChannels()) channel.setTargetNode(bones.get(channel.getTargetNode().getName()));
      }
      for (const child of partScene.listChildren()) child.traverse(node => node.dispose());
    }
    partScene.dispose();
  }
  doc.getRoot().setDefaultScene(scene);
  for (const s of doc.getRoot().listScenes()) if (s !== scene) s.dispose();
  await finish(doc, 'animations');
}
const none = [];
await character(`${HEROES}/Knight.glb`, 'hero-knight', none, weaponLike);
await character(`${HEROES}/Barbarian.glb`, 'hero-berserker', none, weaponLike);
await character(`${HEROES}/Ranger.glb`, 'hero-ranger', none, weaponLike);
await character(`${HEROES}/Rogue.glb`, 'hero-rogue', none, weaponLike);
await character(`${HEROES}/Mage.glb`, 'hero-mage', none, weaponLike);
await character(`${HEROES}/Rogue_Hooded.glb`, 'merchant', none, weaponLike);
{
  const doc = await io.read(`${HEROES}/Knight.glb`);
  for (const anim of doc.getRoot().listAnimations()) { anim.listChannels().forEach(c => c.dispose()); anim.listSamplers().forEach(s => s.dispose()); anim.dispose(); }
  for (const node of doc.getRoot().listNodes()) if (node.getMesh() && weaponLike(node.getName())) { node.getMesh().dispose(); node.dispose(); }
  const dark = fs.readFileSync(new URL('./black-knight-texture.png', import.meta.url));
  for (const texture of doc.getRoot().listTextures()) texture.setImage(dark).setMimeType('image/png');
  await finish(doc, 'monster-black-knight');
}
for (const s of ['Minion', 'Warrior', 'Rogue', 'Mage'])
  await character(`${SKL}/characters/gltf/Skeleton_${s}.glb`, `monster-skeleton-${s.toLowerCase()}`, none, () => false);

async function kit(name, entries) {
  const doc = new Document();
  const scene = doc.createScene('kit');
  for (const [nodeName, file] of entries) {
    const part = await io.read(file);
    const map = mergeDocuments(doc, part);
    const partScene = map.get(part.getRoot().listScenes()[0]);
    const holder = doc.createNode(nodeName);
    for (const child of partScene.listChildren()) holder.addChild(child);
    scene.addChild(holder);
    partScene.dispose();
  }
  doc.getRoot().setDefaultScene(scene);
  for (const s of doc.getRoot().listScenes()) if (s !== scene) s.dispose();
  await finish(doc, name);
}

await kit('dungeon', [
  ['floor', `${DUN}/floor_tile_large.gltf.glb`],
  ['floor-rocks', `${DUN}/floor_tile_large_rocks.gltf.glb`],
  ['floor-dirt', `${DUN}/floor_dirt_large.gltf.glb`],
  ['wall', `${DUN}/wall.gltf.glb`],
  ['wall-cracked', `${DUN}/wall_cracked.gltf.glb`],
  ['pillar', `${DUN}/pillar.gltf.glb`],
  ['barrel', `${DUN}/barrel_large.gltf.glb`],
  ['rubble', `${DUN}/rubble_half.gltf.glb`],
  ['chest', `${DUN}/chest.glb`],
  ['stairs-hole', `${DUN}/floor_tile_big_grate_open.gltf.glb`],
  ['stairs-sealed', `${DUN}/floor_tile_big_grate.gltf.glb`],
  ['torch', `${DUN}/torch_mounted.gltf.glb`],
  ['waystone', `${DUN}/pillar_decorated.gltf.glb`],
  ['banner', `${DUN}/banner_patternA_red.gltf.glb`],
  ['coins', `${DUN}/coin_stack_small.gltf.glb`],
  ['bottle', `${DUN}/bottle_A_green.gltf.glb`],
  ['grave', `${DUN}/sword_shield_broken.gltf.glb`],
  ['merchant-table', `${DUN}/table_small_decorated_A.gltf.glb`],
  ['wall-shelves', `${DUN}/wall_shelves.gltf.glb`],
  ['wall-window', `${DUN}/wall_window_closed.gltf.glb`],
  ['wall-arched', `${DUN}/wall_archedwindow_gated.gltf.glb`],
  ['banner-wall', `${DUN}/banner_patternA_red.gltf.glb`],
  ['banner-thin', `${DUN}/banner_thin_blue.gltf.glb`],
  ['crates', `${DUN}/crates_stacked.gltf.glb`],
  ['barrels-small', `${DUN}/barrel_small_stack.gltf.glb`],
  ['keg', `${DUN}/keg_decorated.gltf.glb`],
  ['shelf', `${DUN}/shelf_large.gltf.glb`],
  ['table', `${DUN}/table_medium_decorated_A.gltf.glb`],
  ['trunk', `${DUN}/trunk_medium_A.gltf.glb`],
  ['box', `${DUN}/box_large.gltf.glb`],
  ['candles', `${DUN}/candle_triple.gltf.glb`],
  ['weapon-rack', `${DUN}/sword_shield.gltf.glb`],
  ['column', `${DUN}/column.gltf.glb`],
  ['stool', `${DUN}/stool.gltf.glb`],
]);
const A = `${ADV}/Assets/gltf`, S = `${SKL}/assets/gltf`;
await kit('weapons', [
  ['sword', `${A}/sword_1handed.gltf`], ['sword-2h', `${A}/sword_2handed.gltf`],
  ['axe', `${A}/axe_1handed.gltf`], ['axe-2h', `${A}/axe_2handed.gltf`],
  ['dagger', `${A}/dagger.gltf`], ['staff', `${A}/staff.gltf`], ['wand', `${A}/wand.gltf`],
  ['crossbow', `${A}/crossbow_2handed.gltf`], ['shield', `${A}/shield_round.gltf`], ['shield-square', `${A}/shield_square.gltf`],
  ['spellbook', `${A}/spellbook_closed.gltf`], ['arrow', `${A}/arrow.gltf`],
  ['skeleton-blade', `${S}/Skeleton_Blade.gltf`], ['skeleton-axe', `${S}/Skeleton_Axe.gltf`], ['skeleton-staff', `${S}/Skeleton_Staff.gltf`],
  ['skeleton-shield', `${S}/Skeleton_Shield_Small_A.gltf`],
  ...['sword_B', 'sword_C', 'sword_D', 'sword_E', 'axe_A', 'axe_B', 'axe_C', 'halberd', 'dagger_A', 'dagger_B', 'spear_A', 'staff_B', 'shield_A', 'shield_B', 'shield_C']
    .map(file => [file.toLowerCase().replace(/_/g, '-'), `${FW}/Assets/gltf/${file}.gltf`]),
]);

const H = `${PACKS}/halloween/Assets/gltf`, NAT = `${PACKS}/forest/Assets/gltf`, FUR = `${PACKS}/furniture/Assets/gltf`, RES = `${PACKS}/resources/Assets/gltf`;
await kit('props', [
  ['coffin', `${H}/coffin.gltf`], ['gravestone', `${H}/gravestone.gltf`], ['candles', `${H}/candle_triple.gltf`],
  ['skull-candle', `${H}/skull_candle.gltf`], ['ribcage', `${H}/ribcage.gltf`], ['bone', `${H}/bone_A.gltf`],
  ['lantern', `${H}/lantern_standing.gltf`], ['shrine', `${H}/shrine_candles.gltf`],
  ['bush', `${NAT}/Bush_1_G_Color1.gltf`], ['bush-low', `${NAT}/Bush_1_D_Color1.gltf`], ['rock', `${NAT}/Rock_1_C_Color1.gltf`],
  ['rock-mossy', `${NAT}/Rock_2_B_Color1.gltf`], ['boulder', `${NAT}/Rock_3_E_Color1.gltf`], ['grass-tuft', `${NAT}/Grass_2_C_Color1.gltf`],
  ['tree', `${NAT}/Tree_1_A_Color1.gltf`],
  ['armchair', `${FUR}/armchair.gltf`], ['cabinet', `${FUR}/cabinet_medium_decorated.gltf`], ['shelf', `${FUR}/shelf_B_large_decorated.gltf`],
  ['lamp', `${FUR}/lamp_standing.gltf`], ['chair', `${FUR}/chair_A.gltf`], ['frame', `${FUR}/pictureframe_standing_A.gltf`],
  ['gold', `${RES}/Gold_Nuggets.gltf`], ['iron', `${RES}/Iron_Nugget_Large.gltf`], ['copper-bars', `${RES}/Copper_Bars_Stack_Small.gltf`],
  ['pallet', `${RES}/Pallet_Wood_Covered_A.gltf`], ['logs', `${RES}/Wood_Log_Stack.gltf`], ['stones', `${RES}/Stone_Chunks_Large.gltf`],
  ['dead-tree', `${NAT}/Tree_Bare_1_A_Color1.gltf`], ['dead-tree-tall', `${NAT}/Tree_Bare_2_B_Color1.gltf`], ['pine', `${NAT}/Tree_4_A_Color1.gltf`],
  ['spire', `${NAT}/Rock_3_K_Color1.gltf`], ['stone', `${NAT}/Rock_1_F_Color1.gltf`], ['crag', `${NAT}/Rock_2_E_Color1.gltf`],
  ['pillar', `${H}/pillar.gltf`], ['log', `${RES}/Wood_Log_A.gltf`],
]);

const clipSets = {
  Big: { Idle: 'Idle', Walk: 'Walk', Attack: 'Punch', Hit: 'HitReact', Death: 'Death', Wake: 'Yes', Sleep: 'Duck' },
  BigArmed: { Idle: 'Idle', Walk: 'Walk', Attack: 'Weapon', Hit: 'HitReact', Death: 'Death', Wake: 'Yes', Sleep: 'Duck' },
  Blob: { Idle: 'Idle', Walk: 'Walk', Attack: 'Bite_Front', Hit: 'HitRecieve', Death: 'Death', Wake: 'Jump' },
  Flying: { Idle: 'Flying_Idle', Walk: 'Fast_Flying', Attack: 'Headbutt', Hit: 'HitReact', Death: 'Death', Wake: 'Yes' },
};

const monsters = [
  ['Big', 'Demon', 'BigArmed'], ['Big', 'Dino', 'Big'],
  ['Big', 'Orc_Skull', 'BigArmed'], ['Big', 'Yeti', 'Big'], ['Big', 'Tribal', 'Big'],
  ['Big', 'MushroomKing', 'BigArmed'],
  ['Blob', 'GreenBlob', 'Blob'], ['Blob', 'Mushnub', 'Blob'], ['Blob', 'Mushnub_Evolved', 'Blob'], ['Blob', 'Fish', 'Blob'],
  ['Blob', 'PinkBlob', 'Blob'], ['Blob', 'GreenSpikyBlob', 'Blob'],
  ['Flying', 'Ghost_Skull', 'Flying'], ['Flying', 'Dragon', 'Flying'], ['Flying', 'Armabee', 'Flying'],
  ['Flying', 'Squidle', 'Flying'], ['Flying', 'Goleling', 'Flying'], ['Flying', 'Goleling_Evolved', 'Flying'],
  ['Flying', 'Alpaking_Evolved', 'Flying'],
  ['Flying', 'Dragon_Evolved', 'Flying'],
];

async function monster(file, name, clips, recolor = {}) {
  const doc = await io.read(file);
  for (const material of doc.getRoot().listMaterials()) if (recolor[material.getName()]) material.setBaseColorFactor(recolor[material.getName()]);
  const wanted = new Map(Object.entries(clips).map(([standard, source]) => [source, standard]));
  for (const anim of doc.getRoot().listAnimations()) {
    const source = anim.getName().replace(/^.*\|/, '');
    const standard = wanted.get(source);
    if (standard) {
      anim.setName(standard);
      wanted.delete(source);
    } else {
      anim.listChannels().forEach(c => c.dispose());
      anim.listSamplers().forEach(s => s.dispose());
      anim.dispose();
    }
  }
  if (wanted.size > 0) throw new Error(`${name}: missing clips ${[...wanted.keys()].join(', ')}`);

  const scene = doc.getRoot().listScenes()[0];
  const bounds = getBounds(scene);
  const height = bounds.max[1] - Math.min(0, bounds.min[1]);
  const holder = doc.createNode('Monster').setScale([1 / height, 1 / height, 1 / height]);
  for (const child of scene.listChildren()) holder.addChild(child);
  scene.addChild(holder);
  await finish(doc, `monster-${name}`);
}

for (const [group, name, set] of monsters) {
  await monster(`${QM}/${group}/glTF/${name}.gltf`, name.toLowerCase().replace(/_/g, '-'), clipSets[set]);
}

const cuteClips = {
  Ground: { Idle: 'Idle', Walk: 'Walk', Attack: 'Bite_Front', Hit: 'HitRecieve', Death: 'Death', Wake: 'Yes' },
  Flying: { Idle: 'Flying', Attack: 'Bite_Front', Hit: 'HitRecieve', Death: 'Death' },
};

const fbx2gltf = path.join(path.dirname(createRequire(import.meta.url).resolve('fbx2gltf')), 'bin', os.type(), os.type() === 'Windows_NT' ? 'FBX2glTF.exe' : 'FBX2glTF');
const converted = fs.mkdtempSync(path.join(os.tmpdir(), 'vaultrift-fbx-'));
execFileSync(fbx2gltf, ['--binary', '--input', `${AM}/FBX/Bat.fbx`, '--output', `${converted}/Bat`], { stdio: 'ignore' });
await monster(`${converted}/Bat.glb`, 'bat', { Idle: 'Bat_Flying', Attack: 'Bat_Attack', Hit: 'Bat_Hit', Death: 'Bat_Death' }, { Main: [0.09, 0.06, 0.14, 1] });
fs.rmSync(converted, { recursive: true, force: true });

const cuteMonsters = [['Cthulhu', 'Flying'], ['Cyclops', 'Ground'], ['Crab', 'Ground']];

for (const [name, set] of cuteMonsters) {
  await monster(`${CM}/glTF/${name}.gltf`, `cute-${name.toLowerCase()}`, cuteClips[set]);
}

{
  const doc = await io.read(`${DUN}/chest.glb`);
  const scene = doc.getRoot().listScenes()[0];
  const bounds = getBounds(scene);
  const height = bounds.max[1] - Math.min(0, bounds.min[1]);
  const holder = doc.createNode('Monster').setScale([1 / height, 1 / height, 1 / height]);
  for (const child of scene.listChildren()) holder.addChild(child);
  scene.addChild(holder);
  await finish(doc, 'monster-mimic');
}
