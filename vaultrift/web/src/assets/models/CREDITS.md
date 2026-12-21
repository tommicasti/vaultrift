# 3D models

The models in this folder come from packs released under CC0 (public domain):

- KayKit Adventurers 2.0, by Kay Lousberg (www.kaylousberg.com): heroes and the merchant
- KayKit Character Pack: Adventurers 1.0, by Kay Lousberg: the base weapons
- KayKit Skeletons 1.1, by Kay Lousberg
- KayKit Character Animations 1.1, by Kay Lousberg
- KayKit Dungeon Remastered 1.0, by Kay Lousberg
- KayKit Fantasy Weapons Bits 1.0, by Kay Lousberg
- KayKit Halloween Bits 1.0, Forest Nature Pack 1.0, Furniture Bits 1.0 and Resource Bits 1.0, by Kay Lousberg: the biome props
- Ultimate Monsters, by Quaternius (quaternius.com)
- Cute Animated Monsters, by Quaternius (quaternius.com)
- LowPoly Animated Monsters, by Quaternius (quaternius.com): the bat, converted from FBX with FBX2glTF

The black knight is the KayKit knight with a recoloured texture (`tools/models3d/black-knight-texture.py`).

They were trimmed and compressed with `tools/models3d/build-models.mjs`. Put every pack in one folder, each under the name the script expects:

| Folder | Pack |
|---|---|
| `adventurers` | KayKit Adventurers 2.0 |
| `adventurers-1` | KayKit Character Pack: Adventurers 1.0 |
| `skeletons` | KayKit Skeletons 1.1 |
| `animations` | KayKit Character Animations 1.1 |
| `dungeon` | KayKit Dungeon Remastered 1.0 |
| `fantasy-weapons` | KayKit Fantasy Weapons Bits 1.0 |
| `halloween` | KayKit Halloween Bits 1.0 |
| `forest` | KayKit Forest Nature Pack 1.0 |
| `furniture` | KayKit Furniture Bits 1.0 |
| `resources` | KayKit Resource Bits 1.0 |
| `ultimate-monsters` | Ultimate Monsters |
| `cute-monsters` | Cute Animated Monsters |
| `animated-monsters` | LowPoly Animated Monsters |

```
cd tools/models3d
npm install
node build-models.mjs <packs folder> ../../web/src/assets/models
```
