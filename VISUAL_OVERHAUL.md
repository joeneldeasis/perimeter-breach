# Visual overhaul

Phase 8.8 reviewed Perimeter Breach as a playable tactical FPS. Foundry is the default deathmatch map. The review used a real Chrome session, ten bots, and the production character, weapon, and environment assets.

Phase 9 was not started.

## Acceptance shots

Captured from the default Foundry team deathmatch unless noted. Canonical filenames for review:

- `phase88_default_spawn.png`
- `phase88_indoor.png`
- `phase88_outdoor.png`
- `phase88_first_person_weapon.png`
- `phase88_reload.png`
- `phase88_enemy_character.png`
- `phase88_active_combat.png`
- `phase88_ten_bot_deathmatch.png`
- `phase88_perf_overlay.png` (overlay enabled for measurement)
- `phase88_foundry_deathmatch.mp4` (full match recording)

| Shot | Result |
| --- | --- |
| Default deathmatch spawn | Outdoor Foundry yard, brick facade, textured concrete, cover props, service pistol, gloved hands, ten bots. |
| Indoor environment | Foundry hall with brick walls, worn concrete, crane, ducts, shelves, crates, and barrels. |
| Outdoor environment | Same yard as the default spawn, with sky, facade, and industrial props. |
| First-person weapon | Poly Haven service pistol held by Rocketbox tactical arms. |
| Reload animation | Pistol tilted through the reload, magazine motion, and an ejected shell. |
| Enemy character | Vesper operators in ACU, helmet, vest, boots, and gloves, holding service pistols. |
| Active combat | Live kill feed, bots aiming, standing, and using cover. |
| Ten-bot deathmatch | HUD reported `BOTS 10/10` while the match clock and scores advanced. |

## Rejection checks

The captured production views passed the hard rejection checks:

- Visible hands are Rocketbox tactical arms with fingers and gloves.
- The first-person and bot weapons use `assets/weapons/service_pistol.glb`.
- Vesper and Aegis use the licensed Rocketbox operators.
- Foundry uses brick, concrete, metal, props, and decals.
- Surfaces keep photographed albedo. Software fallback reduces texture size and still shows the material.
- Missing production files fail closed. The manifest now lists the Foundry kits that the map loads.
- Bot poses in the combat shot include aim, stand, and crouch.
- The performance overlay is off by default. It remains available in Settings.

## Fixes made during acceptance

- The performance overlay is off unless the player enables it.
- First-person arm lighting uses a warmer key and a weaker rim so the gloves read as fabric.
- Software rendering draws at most 960×540 and caps textures at 256 px. Hardware presets are unchanged.
- The capability probe releases its temporary WebGL context before the game renderer starts.
- Software boots precompile world and viewmodel shaders before the first frame.
- Software sky uses the panorama as `scene.background`.
- Foundry instanced modules participate in frustum culling.
- A lost WebGL device now shows “The graphics device was lost. Restart the match.”

## Measured behavior on this VM

Chrome ran on SwiftShader. There is no GPU in this environment.

- A successful ten-bot Foundry match kept the WebGL context alive, advanced the clock, and recorded kills.
- JavaScript heap during that match was about 474 MB.
- Presented frames on SwiftShader took about 12–17 seconds. The HUD FPS counter reads 0 at that frame time.
- SwiftShader context loss is still intermittent. Some boots fail shader compile with an empty info log and then lose the device. A failed boot shows the restart message.
- Stable 60 FPS on a Radeon 680M was not measured here. Medium remains the starting preset for that class of GPU.

## Remaining visual limits

- First-person hands sit large in the frame, and the pistol reads small beside them.
- Software fallback skips shadows, IBL, GTAO, and SMAA, so this VM looks flatter than the hardware path.
- Mixamo clips and Sketchfab first-person arms were not downloaded. See `ASSET_LICENSES.md`.
