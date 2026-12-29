# Asset licenses

Production files live under `assets/`. Per-file records are in `assets/manifest.json`. This page is the license summary for the shipped set.

## License summary

| License | What it covers |
| --- | --- |
| CC0-1.0 | Poly Haven models, HDRIs, and the Foundry sky panorama. ambientCG surface textures and Foundry decals. |
| MIT | Microsoft Rocketbox characters and the extracted first-person arms. |
| MIT and CC0-1.0 | `assets/animations/rocketbox-combat.glb`, which combines Rocketbox locomotion with Quaternius combat clips. |

## Sources

- Poly Haven assets are CC0. https://polyhaven.com
- ambientCG textures are CC0. https://ambientcg.com
- Foundry ambient-occlusion maps for Concrete015, Concrete034, Asphalt012, and MetalWalkway013 are cavity maps derived from those ambientCG displacement maps.
- Foundry dirt and stain decals use ambientCG SurfaceImperfections003 and SurfaceImperfections015.
- Microsoft Rocketbox avatars are MIT. Copyright (c) 2020 Microsoft. https://github.com/microsoft/Microsoft-Rocketbox
- Quaternius Universal Animation Library Standard clips are CC0. Aim, shoot, and reload poses in the combat library are retargeted onto the Rocketbox rig.

## Runtime assets

| Asset | Path | License |
| --- | --- | --- |
| Vesper and Aegis operators, including LODs | `assets/characters/` | MIT |
| First-person tactical arms | `assets/viewmodels/tactical_arms.glb` | MIT |
| Combat animation library | `assets/animations/rocketbox-combat.glb` | MIT and CC0-1.0 |
| Service pistol | `assets/weapons/service_pistol.glb` | CC0-1.0 |
| Foundry facade kit and industrial modules | `assets/environments/` | CC0-1.0 |
| Foundry props | `assets/props/` | CC0-1.0 |
| Surface textures | `assets/textures/` | CC0-1.0 |
| Dirt and stain decals | `assets/decals/` | CC0-1.0 |
| Abandoned hopper HDRI and sky | `assets/hdri/` | CC0-1.0 |

`assets/environments/foundry_facade_kit.glb` is the map facade kit assembled from Poly Haven industrial modules. The other Foundry files use their Poly Haven asset pages, recorded in the manifest.

## Not downloaded

- Mixamo combat clips require an Adobe login: https://www.mixamo.com/
- Sketchfab first-person arms returned HTTP 401 without an authenticated session: https://sketchfab.com/3d-models

Those sources were not used. The game loads the Rocketbox arms and the retargeted combat library instead.
