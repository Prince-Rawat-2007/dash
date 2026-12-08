# Custom 3D Models Guide (Black Panther & Luna Snow)

The trainer ships with built-in articulated stylized 3D rigs matching Marvel Rivals capsule proportions (~1.8m tall) so it works immediately out of the box.

To replace them with extracted or custom **Black Panther** and **Luna Snow** 3D models:

## Option A: Drop-in via In-App Model Manager
1. Click **Models** in the top HUD (or press `Tab` -> **Models**).
2. Drag & drop your `.glb` file into the **Black Panther** or **Luna Snow** slot.
3. Models are cached locally in your browser's IndexedDB.

## Option B: Place in `public/models/`
1. Put `black_panther.glb` and/or `luna_snow.glb` inside `public/models/`.
2. Reload the app — they will load automatically.

## Blender Conversion Checklist (`.psk` / `.fbx` -> `.glb`)
1. Import `.psk` (with ActorX importer) or `.fbx` into Blender.
2. **Scale & Orientation:** Ensure character height is `~1.8m` (1 Blender unit = 1m), feet resting at `Y = 0` (`Z = 0` in Blender before glTF export), facing **`+Y` in Blender** (which exports as **`+Z` forward** in glTF).
3. **Materials:** Connect diffuse/albedo, normal, and roughness textures to `Principled BSDF`.
4. **Animations (Optional):** Name NLA tracks or Actions cleanly (`Idle`, `Run`, `Dash`, `Kick`, `Throw`, `Slash`, `Ultimate`, `Skate`, `Hit`). Missing clips fall back cleanly to procedural rig motion.
5. **Export:** `File -> Export -> glTF 2.0 (.glb)` with **+Y Up** checked and **Compression (Draco)** optional.
