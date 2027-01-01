# LockSim

`node serve.mjs`, then open http://localhost:5188. Needs internet for three.js and the font.

- `sim.js`: pin tumbler physics (no rendering), lock definitions and a test bot. Tuning lives in the constants at the top, `cut()` (pin shapes) and `LOCKS`.
- `scene.js`: three.js bench, lock and tools, built from the same pin and pick profiles the physics uses.
- `audio.js`: synthesised clicks and scrape. `main.js`: modes, scoring, input, coaching.
- `node test.mjs <tension N> <pick N> [first lock] [last lock]` runs the bot; `node rake.mjs` tries raking.
