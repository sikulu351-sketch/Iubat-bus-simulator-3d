# Notes for contributors and coding agents

Browser-only Three.js game. No server, no accounts, no database. Continue from `PLAN.md`.

## Layout

- `src/config.js`: all tuning (bus handling, start, destination, bounds, cameras, quality)
- `src/core/`: `Game` (loop, states, wiring), `EventBus`, adaptive quality, seeded random
- `src/world/cityData.js`: the map as data. Edit roads, signs, stops and bridges here
- `src/world/RoadNetwork.js`: junctions, segments, routing. No Three.js, so gameplay code can use it
- `src/world/CollisionWorld.js`: static boxes in a grid, tested against the oriented bus
- `src/world/build*.js`: generators for roads, buildings, props and landmarks, run by `City.js`
- `src/vehicle/`: `BusPhysics` (state and maths) and `BusModel` (meshes)
- `src/input`, `src/camera`, `src/audio`, `src/ui`: one concern each
- `src/systems/`: gameplay features. `NavigationSystem` is the example to copy

## Conventions

- Metres, seconds, radians. North is -Z, east is +X. Vehicles face -Z at heading 0; positive heading and steer turn left.
- Bangladesh drives on the left. Use `leftSide()` and `roadHeading()` instead of working out signs by hand.
- Roads are axis-aligned. Collision boxes, building lots and junction shapes rely on it.
- Physics and systems run at a fixed 60 Hz while driving. Rendering runs at display rate.
- Static quads go through `GeometryBatch`, repeated props through `InstanceBatch`. Both split by map cell to keep draw calls low on phones.
- `part()` drops UVs. Everything passed to one `merge()` must either all have a tint or all have none.
- Each city builder has its own fixed random seed. Adding a random call shifts everything generated after it in that builder.

## Adding a feature

```js
game.addSystem({ init(game) {}, update(dt) {}, reset() {} });
```

Events: `game:state`, `bus:gear`, `bus:gear-denied`, `bus:collision` `{ impact }`, `nav:update`, `nav:arrived`, `action:camera|gear|mute|pause`.
States: `loading`, `menu`, `driving`, `paused`, `arrived`, mirrored on `body[data-state]` for CSS.

## Decisions

- Built with plain JavaScript and Vite because the brief asked for Three.js and JavaScript.
- The HUD is DOM and SVG over the canvas, so text stays sharp and buttons handle multi-touch.
- The cab view hides the driver and windscreen glass so the road stays clear.
- Shop names are invented. Avoid real brands.
