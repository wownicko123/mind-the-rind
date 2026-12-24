# Mind the Rind

[![Buy me a coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/nickgardnei)

Ride a wheel of cheese across the sky. Roll it, lean it, hop the gaps, and do not drop it.

**[Play it in your browser](https://wownicko123.github.io/mind-the-rind/)**

![The title screen: a white mouse waving from the top of a cheese wheel at night, with six courses to choose from](docs/title.jpg)

A 3D browser game in one HTML file. It needs a modern browser with WebGL 2, and an internet connection for the 3D library, two fonts and the leaderboard.

## The courses

| | |
|---|---|
| ![Hopping between cream crackers above the clouds](docs/world-1.jpg) | **Morning Cheddar.** Planks, crackers, lifts and a mousetrap. [Map](docs/course-1.svg) |
| ![Jumping a rolling pin on a slab of butter at sunset](docs/world-2.jpg) | **Red Leicester Sunset.** Butter, rolling pins and a very keen toaster. [Map](docs/course-2.svg) |
| ![Sliding over ice toward a giant candle in the snow](docs/world-3.jpg) | **Brie Cold Outside.** Ice, gusts and a climb round a candle. [Map](docs/course-3.svg) |
| ![Landing on a glowing plank at night](docs/world-4.jpg) | **Midnight Stilton.** Swinging cheeses, vanishing planks and the moon. [Map](docs/course-4.svg) |
| ![A huge round shadow creeping up behind the mouse under a dark red sky](docs/world-5.jpg) | **Great Balls of Edam.** Things roll at you. Then something very large rolls after you. [Map](docs/course-5.svg) |

**Lucky Dip** makes up a course from a number. Today's is the same for everybody and has its own leaderboard; Shuffle gives you one of your own. A robot rides every dip before you see it, so they can all be finished.

## Controls

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Roll, brake, reverse | `W` `S` or up and down | Left stick or triggers | Drag on the left |
| Lean and steer | `A` `D` or left and right | Left stick | Drag on the left |
| Hop, hold for higher | `Space` | A / Cross | Hop button |
| Back to the last flags | `R` | | Pause menu |
| Pause, sound, music | `P`, `M`, `N` | Start | Buttons |

Drag with the mouse to look around. On the title screen, left and right change course.

## The leaderboard

One best ride per player for each course. The name you type is shown to everyone who plays; nothing else is asked for. The browser keeps a random number to recognise you by, and the score keeper stores only a scrambled form of it.

It runs as one small Netlify Function in [`leaderboard/`](leaderboard), which goes live by itself when that folder changes on `main`. It only takes scores from the public page, throws out impossible times and hides rude names. Times are still sent by the player's own browser, so treat it as a friendly board, not a competition with prizes. Anywhere else, or offline, scores stay on the device.

```sh
cd leaderboard && npm install
npm run pack    # after changing src/scores.mjs
npm test        # checks the rules, then the packed file against Netlify's own storage emulator
```

## How it is put together

| File | What it does |
|---|---|
| `src/10_physics.js` | The wheel: a rounded disc rolling on boxes, cylinders and balls, 240 steps a second |
| `src/20_kit.js` | The pieces courses are built from, and how each of them moves |
| `src/25_courses.js` | The five courses, and the recipe for Lucky Dips |
| `src/27_robot.js` | The robot rider that proves a course can be finished |
| `src/30_gfx.js` | Renderer, sky, soft shadows, contact shading, bloom and colour |
| `src/40_shapes.js` | Carves round things from distance fields; shared materials |
| `src/45_themes.js` | Five skies and five cheeses, all plain numbers |
| `src/50_wheel.js`, `src/60_mouse.js` | The cheese and its rider: fur, limbs, tail and scarf |
| `src/65_pieces.js` | Ice, rolling pins, toaster, Edams, hanging cheese, planks of light |
| `src/70_world.js` | Cloud sea, moon, wood grain, decks, scenery and picnic things |
| `src/80_fx.js`, `src/85_audio.js` | Crumbs, snow, fireflies and confetti; all sound is synthesised |
| `src/88_board.js` | The leaderboard, from the player's side |
| `src/90_game.js` | Input, camera, checkpoints, scoring and menus |
| `src/page.html` | The page and its styles |

There are no image, model or sound files. Everything is made in code when the page loads.

`index.html` is built from `src/`, so edit the sources and rebuild:

```sh
npm run build   # joins src/ into index.html
npm test        # robots ride every course at four skill levels, plus a run of Lucky Dips
npm run map     # redraws the course maps in docs/
```

The robots press only what a player can press, so if they all finish, every gap is fair. `node test/run.js 5 20 0.5 -v` sends twenty middling ones round course 5 and tells you where they fall off.

## Good places to start tinkering

- **Feel:** the constants at the top of `src/10_physics.js` (`VMAX`, `JUMP`, `G`).
- **A new course:** copy one of the functions in `src/25_courses.js` and add it to `LEVELS`. To give it a leaderboard, add its name to `LEVELS` in `leaderboard/src/scores.mjs` too.
- **A new sky or cheese:** add a set of numbers to `src/45_themes.js`.

## Credits

[three.js](https://threejs.org) (MIT). Fonts: Caprasimo and Nunito, from Google Fonts (OFL). The score keeper packs in Netlify's [blobs](https://github.com/netlify/primitives) library (MIT).
