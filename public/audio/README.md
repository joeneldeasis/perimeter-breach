# Perimeter Breach audio

All gameplay sounds in Phase 15 are **procedural syntheses** generated at runtime (Web Audio API). No copyrighted samples are shipped in this folder.

- Footsteps vary by surface material (concrete, metal, wood, sand, plaster).
- Weapons use profile-shaped noise bursts aligned with `WeaponDefinition.audio.profile`.
- Ambience loops are soft wind/hum layers with indoor/outdoor crossfade.

Future CC0 sample packs may be listed in `assets/manifest.json`; wire them through `SpatialAudioEngine` without changing gameplay code.