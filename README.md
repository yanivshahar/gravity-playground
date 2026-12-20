# Gravity Playground

An interactive multi-mode physics playground exploring how gravity, geometry, and rotation change the way you walk, jump, and fall across different worlds.

**Live Demo (GitHub Pages):**
- **2D Planetary Jump:** https://yanivshahar.github.io/gravity-playground/
- **3D Rotating Flat Disc:** https://yanivshahar.github.io/gravity-playground/disc.html

## Modes

### 1. Planetary Jump (2D) — `index.html`
- **12 Solar System & 6 Sci-Fi World Presets**: Pluto through The Sun (`274 m/s²`), plus Pandora, Arrakis, Miller's Planet, Vulcan, Krypton, and Planet Vegeta.
- **Logarithmic Gravity & Jump Power Sliders**: Smoothly dial surface gravity from `0.1` to `300 m/s²` (`0.01g` – `30.6g`) and takeoff velocity with live theoretical readouts.
- **Jump Boxes, Earth Comparison Ghost, Trajectory Trail & Height Landmarks**: Pure Canvas 2D with zero external dependencies.

### 2. Flat Disc World (3D) — `disc.html`
- **True Finite-Disc Newtonian Gravity**: Precomputed 2D axisymmetric gravitational field for a uniform finite-thickness disc — gravity pulls toward the center of mass, making the outer edge feel like a steep uphill cliff (`50°–75°`). Toggle **Uniform Downward** mode to compare with flat-earth fiction.
- **Live Sliders**: Adjust **Disc Radius (Size)** (`15–80 m`), **Disc Mass** (`10¹²–4.5×10¹⁵ kg`), and **Rotation Speed** (`-12` to `+12 RPM`) in real time.
- **Walking, Slipping & Jumping on a Rotating Disc**:
  - Articulated 3D explorer aligns to local perceived "up" (`-g_eff`), slips when effective slope exceeds boot friction, curves sideways under Coriolis forces while walking or jumping, can stand sideways on the outer rim wall or underside, and flies off tangentially into space at high RPM.
- **Dual Reference Frame Camera (`C`)**: Switch seamlessly between **Co-Rotating (Disc)** (watch Coriolis curves on the surface) and **Inertial (Space)** (watch straight-line tangential launches).
- **3D Force Vectors & Perceived-Up Tilt Needles**: Visualize Gravity, Centrifugal, Coriolis, and Effective Down vectors live.
- **5 Curated 3D Diorama Worlds** (separate from 2D `planets.js`): **Emerald Isle**, **Foundry Core** (spinning sawblades & smelter tower), **Pastel Toybox**, **Sunstone Oasis**, and **Astral Glacier**, each with animated multi-part stylized props, tailored lighting, and painterly biome textures.

## Architecture (Built to Grow)
```text
gravity-playground/
├── index.html          # Mode 1: 2D Planetary Jump
├── disc.html           # Mode 2: 3D Rotating Flat Disc (Three.js ESM)
├── styles.css          # Shared Gravity Playground UI & theme tokens
├── planets.js          # Shared 18 Solar System & Sci-Fi themes
├── app.js              # 2D Planetary Jump simulation
└── js/
    ├── modes.js        # Central mode registry & auto-rendered mode switcher
    └── disc/
        ├── physics.js  # Pure 3D finite-disc Newtonian gravity + rigid cylinder physics
        ├── themes.js   # 5 curated 3D stylized diorama world palettes & lighting
        ├── textures.js # Painterly biome ground & sculpted island crust textures
        ├── props.js    # Handcrafted animated multi-part 3D diorama landmarks
        ├── character.js# Sleek cartoon explorer + lean 3D force vector arrows
        ├── camera.js   # Co-rotating & inertial 3D follow/orbit camera (mouse + touch pinch)
        └── main.js     # Three.js scene, trails, particles & UI orchestrator
```

To add a new mode later (e.g., Ringworld, Orbital Sandbox, or Hollow Sphere):
1. Create a new HTML page (e.g. `ringworld.html`) sharing `styles.css`, `planets.js`, and `js/modes.js`.
2. Put its modules in `js/<mode-name>/`.
3. Add one entry to `MODES` in `js/modes.js` — every page's mode switcher updates automatically.

## Running Locally
Because the 3D Flat Disc mode uses native ES modules, serve the folder with any static web server:

```bash
python -m http.server 8000
```
Then open `http://localhost:8000/` (2D) or `http://localhost:8000/disc.html` (3D).
