# The studio

This makes the films and pictures of the room in `public/room`. The app doesn't need it.

```
node studio/make.mjs
```

It needs [ffmpeg](https://ffmpeg.org) with SVT-AV1 (set `FFMPEG` if it isn't on your
path), a graphics card with WebGPU, and about an hour. Everything in between goes to
`studio/work`. With `node studio/make.mjs places` it makes only the rooms, in a few minutes,
and packs them with the people that are already in `studio/work`.

There are no models or pictures from anywhere else. Every shape is described in numbers:

| File | What it is |
| --- | --- |
| `home.mjs`, `corner.mjs` | The living room and somebody's corner, and what the seven people look like |
| `rare.mjs`, `cabinet.mjs` | The rare things in every state, and a cabinet to show them |
| `person.mjs` | How a person is built, for any pose |
| `motion.mjs` | All movements, and how one leads to the next |
| `sets.mjs` | The cameras and the colours of the walls |
| `mats.mjs`, `textures.js` | Materials, and the few painted pictures |
| `geo.mjs`, `bvh.mjs` | Turning shapes into triangles, and sorting them |
| `render.*`, `light.wgsl`, `smooth.wgsl` | A small path tracer that runs in a hidden window |
| `rects.mjs` | Which part of the picture each movement needs |
| `pack.mjs` | Packs it all into one small file per person |
| `check.mjs` | Checks the movements: no jumps, no feet through the floor |

A person is drawn apart from the room, with a second picture that says how much of the
room is covered or in shadow. That is why the app can put anybody into any corner.
