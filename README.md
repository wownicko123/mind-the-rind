# Mind the Rind

Ride a wheel of cheese across the sky. Roll it, lean it, hop the gaps, and do not drop it.

![The title screen: a white mouse waving from the top of a cheese wheel](docs/title.jpg)

A 3D browser game in one HTML file. Open `index.html` in a modern browser and press Play. It needs WebGL 2, and an internet connection the first time for the 3D library and two fonts.

## Controls

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Roll, brake, reverse | `W` `S` or up and down | Left stick or triggers | Drag on the left |
| Lean and steer | `A` `D` or left and right | Left stick | Drag on the left |
| Hop, hold for higher | `Space` | A / Cross | Hop button |
| Back to the last flags | `R` | | Pause menu |
| Pause, sound, music | `P`, `M`, `N` | Start | Buttons |

Drag with the mouse to look around.

## How it is put together

| File | What it does |
|---|---|
| `src/10_physics.js` | The wheel: a rounded disc rolling on boxes and cylinders, 240 steps a second |
| `src/20_level.js` | The course, laid out with a small builder, plus everything on it that moves |
| `src/30_gfx.js` | Renderer, sunlight, soft shadows, contact shading, bloom and colour |
| `src/40_shapes.js` | Carves round things from distance fields; shared materials |
| `src/50_wheel.js`, `src/60_mouse.js` | The cheese and its rider: fur, limbs, tail and scarf |
| `src/70_world.js` | Cloud sea, wood grain, decks, props and set pieces |
| `src/80_fx.js`, `src/85_audio.js` | Crumbs, dust and confetti; all sound is synthesised |
| `src/90_game.js` | Input, camera, checkpoints, scoring and menus |
| `src/page.html` | The page and its styles |

There are no image, model or sound files. Everything is made in code when the page loads.

`index.html` is built from `src/`, so edit the sources and rebuild:

```sh
npm run build   # joins src/ into index.html
npm test        # robot riders go round the course at four skill levels
npm run map     # redraws docs/course-map.svg
```

The robots press only what a player can press, so if they all finish, every gap is fair. Run `node test/run.js 20 0.5 -v` to see where the clumsier ones fall off.

## Good places to start tinkering

- **Feel:** the constants at the top of `src/10_physics.js` (`VMAX`, `JUMP`, `G`).
- **Course:** `deck`, `round`, `corner` and `gate` calls in `src/20_level.js`.
- **Time of day:** `SUN` and `skyCol` in `src/30_gfx.js`.

## Credits

[three.js](https://threejs.org) (MIT). Fonts: Caprasimo and Nunito, from Google Fonts (OFL).
