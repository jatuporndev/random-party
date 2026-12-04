# Random Party: character and monster art pipeline

## 1. What SpriteCast is

SpriteCast (https://github.com/Sunghwan0112/spritecast, MIT) is a Claude Code plugin that turns one illustration into game sprites. Its core idea is: **3D does the moving and the camera; the image model only redraws each rendered frame in the character's look.**

Its workflow:

1. **Turnaround.** An image model draws front/side/back views from the illustration.
2. **3D model.**
   - Tripo (or Meshy) builds a rigged model, adds a walk and an idle. Paid: about $0.75 per character.
   - Without Tripo, SpriteCast's bundled mannequin can supply the poses instead.
3. **Render guides.** three.js renders every frame from the game's camera, 30° down and 2:1 isometric by default, in 8, 4 or cardinal facings. Each frame gets a projected ground shadow.
4. **Draw.**
   - OpenAI GPT Image redraws the guides, 4 frames per call. Paid: about $0.5–3 per animation set.
   - The front facing is drawn first, and the other facings follow it.
5. **Finish.**
   - Each drawn frame is fitted back onto its render: head sizes steadied, edges cleaned.
   - Frames that drift too far from their render are flagged for a redraw.
   - Output: strips, a shadow per frame, anchors, and `character.json`.
6. **Export.** Godot 4, Unity, Phaser 3 or Aseprite, at sizes from 512 px down to 32 px.

Useful extras:

- 86 CC0 motions from the Quaternius Universal Animation Library.
- A frame editor and a hand-fix tool.
- A free `--manual` mode: no API calls; you paste each prompt into the ChatGPT app yourself.

**Not integrated.** SpriteCast has not been installed or run on this project. Its drawing step needs `OPENAI_API_KEY`, and optionally `TRIPO_API_KEY`, and both cost money. Nothing in this repository calls a paid service.

## 2. Fit with Random Party

Random Party renders the board and battles in **real-time 3D** (React Three Fiber). The player can orbit the camera, and battles use a separate stage camera. SpriteCast's output is 2D sprites drawn for **one fixed camera**, so dropping them onto the free-orbit board would mix perspectives, which the brief forbids.

**Recommendation:** keep the 3D architecture and apply SpriteCast's 3D-guided consistency principles to 3D models.

| Asset | Pipeline |
|---|---|
| Playable heroes, NPCs, monsters, bosses | Stylized 3D models (GLB) on two shared rigs (humanoid and quadruped), plus custom rigs for flyers and the boss. They play animations from one shared library. In-engine toon shading and outlines give every asset the same look. |
| Design references | An image model draws turnarounds from the creature spec. This is SpriteCast's turnaround step, used as a modelling reference. |
| Portraits, icons, shop art, results cards | SpriteCast-style renders: render the final 3D model at a fixed 3/4 camera, then an optional image-model paint-over that keeps the render's silhouette. |
| Optional sprite LOD (far zoom, low-end devices) | Lock the board camera to 8 yaw steps at a fixed pitch, and use SpriteCast 8-direction strips as impostors. |

## 3. Art direction

- **Look:** chunky chibi proportions (head about 40% of height), toon shading with a 3-step gradient, a dark plum outline `#2a1b3d`, saturated candy colours, and soft hemisphere light from a warm sun.
- **Silhouette first:** every creature must read as a black shape at 64 px. The Phase 1 figures follow this: horned helmet, pointed hat, hood, mitre, feathered cap and plumed helm for the classes; blob, long-eared goblin, bony frame, four-legged wolf, round bear, bat, bird, flame, mushroom, chest, golem and volcanic boss for the monsters.
- **Colour identity:**
  - Each class has a signature body colour: Warrior red, Mage violet, Thief green, Cleric ivory, Archer teal, Knight steel.
  - Each player has a team colour on the cape and collar ring. Equipment never changes the face, body or team colour.
- **Faces:** big glossy eyes with a single white highlight, blush marks, a simple mouth. Monsters reuse the same eye style so they belong to the same world.
- **Scale:** humanoid heroes are 1.0 m. Small monsters are 0.7–0.9, large ones 1.2–1.25, and bosses 2.0 or more. Bosses also get emissive accents and their own light.

## 4. Customisation model (designed, not yet implemented)

```
character = body(rig, proportions) + face(eyes, mouth, skin) + hair(style, colour)
          + outfit(class base) + equipment(weapon, shield, armor, accessory)
```

- Each part is a separate GLB attached to named sockets: `head`, `hand_R`, `hand_L`, `back`, `chest`.
- Equipment swaps only the meshes in its slot. Face, body and team colour are never touched.
- `ItemDef` will gain a `model` field naming the slot mesh.

## 5. Naming convention

```
art/
  source/                     # originals, never overwritten by tools
    heroes/warrior/warrior_turnaround_v01.png
    monsters/goblin/snaggle/snaggle_concept_v01.png
  rigs/  humanoid_v1.glb  quadruped_v1.glb  flyer_v1.glb
  anim/  humanoid/idle.glb walk.glb run.glb attack.glb strike.glb cast.glb defend.glb hit.glb victory.glb defeat.glb death.glb
         quadruped/idle.glb walk.glb pounce.glb hit.glb death.glb
  build/                      # generated, safe to delete and rebuild
    models/hero_warrior_base.glb
    models/mon_wolf_mossfang.glb
    portraits/mon_wolf_mossfang_portrait_512.png
    sprites/<id>/<id>_<anim>_<dir>_<frame:03>.png      # dir = s se e ne n nw w sw
    sprites/<id>/<id>_<anim>.json                      # frames, fps, anchor, shadow
```

IDs follow the data files: `hero_<class>`, `mon_<category>_<monsterId>`, `boss_<monsterId>`, `npc_<role>`.

## 6. Quality checks before an asset is accepted

The automated checks (planned in `art-pipeline/qc`) compare each frame with its 3D guide:

- silhouette IoU against the guide must be at least 0.85;
- the head box must stay within ±6% of the reference size;
- the foot anchor must stay within 2 px of the shadow anchor;
- the colour palette must stay within ΔE 8 of the reference sheet;
- the weapon socket must stay inside the hand mask.

A frame that fails is redrawn, never stretched to fit. These checks follow SpriteCast's 0.76–0.97 render-fit scoring. A person then checks the brief's 9-point list.

## 7. Phase 1 visual prototype (done, in engine)

Four prototype creatures were built as procedural toon models, each with idle, walk, attack, cast, hit, defend, victory and KO motion:

- **Playable hero:** all 6 classes; Warrior "Pip" shown.
- **Humanoid monster:** Snaggle Goblin and Hobgrunt Chief.
- **Quadruped monster:** Mossfang Wolf and Frostfang Alpha, a four-legged body that is not a humanoid rig.
- **Boss:** Cragmaw, the Mountain Glutton: 2× scale, glowing magma belly, its own light.

They are **stand-ins** that define silhouette, palette and proportions. They are not final assets. Their specs are in `art-pipeline/specs/*.json` and are the input to the production pipeline below.

## 7a. Decision: code rig first (Phase 1a, 2026-12-04)

The main pipeline is now a rig written in code, based on the ideas in `pptr/js/art/forge.js` but rendered live in 3D, not as pixel art. See `docs/PROTOTYPE_TO_GAME.md` part 3.

- **Where it lives:** `apps/client/src/rig/`.
  - `human.ts` builds the humanoid rig (20 joints).
  - `blob.ts` builds the slime rig.
  - `humanClips.ts` and the clips in `blob.ts` hold the keyframed moves.
  - `ik.ts` is the two-bone IK for arms and legs, plus weapon aiming.
  - `controller.ts` plays the clips: crossfades, events, springs for the cape and plume, and blinking.
- **Interface:** every figure is driven through `FigureHandle` (`play`, `until`, `socket`, `setTimeScale`).
- **Budget:** at most 6,000 triangles and 26 meshes per character, enforced by `apps/client/test/rig.test.ts`.
- **Owner rule (2026-12-04):** no external model files of any kind. Every character, monster and prop is built in code, like pptr's forge.js. The CC0 GLB fallback is cancelled.
- **Rigs (Phase 1b, all 23 figures):**
  - **Human rig (`human.ts`):** the 6 classes plus goblins, skeleton, Fungal Sage, Ironshell and Cragmaw. Each is a look (hat, face, weapon, off-hand, robe, armour, bulk) on the same 20 joints and 16 clips.
  - **Quadruped (`quad.ts`):** wolf and bear, with a jaw.
  - **Flyer (`flyer.ts`):** bat and bird, with two-part flapping wings.
  - **Blob (`blob.ts`):** slime, wisp and the mimic chest, whose lid is its jaw.
- **Equipment shows on the body (`gear.ts`):** every weapon, shield and armour item maps to a shape and colours, so equipping Ember Saber puts a red sword in the hand, Tower Shield on the arm, and Plate Armor on the chest. Accessories show as a glowing charm. The figure rebuilds when the equipment changes.

The paid steps below (image model, Tripo) are optional. Use them only if a later phase wants more detail than the code rig can give.

## 8. Production pipeline (Phase 5)

1. **Spec.** Write `art-pipeline/specs/<id>.json`: look, palette, proportions, rig, animations.
2. **Turnaround.** Generate front, ¾ and back views with an image model, through SpriteCast `--manual` (free) or the API (paid, approval needed). Pick and keep one design.
3. **Model.** Either:
   - Tripo, from the turnaround (paid, about $0.75); or
   - by hand in Blender at 1.5–4k triangles.
   Retarget onto the shared rig.
4. **Animate.** Apply the shared library: Quaternius UAL (CC0, the same set SpriteCast bundles) plus custom attack, strike and cast moves. Fix foot sliding with a foot-lock pass and weapon placement with sockets.
5. **Export.** GLB with Draco compression goes to `apps/client/public/models/`, and `MonsterDef.look.model` points to it.
6. **QC.** Render the asset at both game cameras (board and battle) next to the existing cast, then run the checks in section 6.

## 9. Costs and approvals

| Item | Cost | Status |
|---|---|---|
| SpriteCast plugin | free (MIT) | not installed |
| OpenAI GPT Image (drawing) | about $0.5–3 per animation set | **needs your API key and approval** |
| Tripo 3D (models) | about $0.75 per character, $0.30 per animal | **needs your API key and approval** |
| SpriteCast `--manual` mode | free, slower (you paste into ChatGPT) | available |
| Quaternius UAL animations | free (CC0) | available |
