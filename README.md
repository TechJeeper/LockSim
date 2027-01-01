# LockSim

Play it at https://locksim.techjeeper.com/

`node serve.mjs`, then open http://localhost:5188. Needs internet for three.js and the font.

- `sim.js`: pin tumbler physics (no rendering), lock definitions and a test bot. Tuning lives in the constants at the top, `cut()` (pin shapes) and `LOCKS`.
- `scene.js`: three.js bench, lock and tools, built from the same pin and pick profiles the physics uses.
- `audio.js`: synthesised clicks and scrape. `main.js`: modes, scoring, input, coaching.
- `node test.mjs <tension N> <pick N> [first lock] [last lock]` runs the bot; `node rake.mjs` tries raking.

The hooks are modelled on the Sparrows range. Their shapes are drawn by eye from the maker's product photos and the sizes are estimates. LockSim is not affiliated with Sparrows.
