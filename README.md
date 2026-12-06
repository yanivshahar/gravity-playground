# Gravity Playground

An interactive visualization of planetary gravity where you control a stickfigure that can run and jump across different worlds in the Solar System — or dial in any custom gravity with a slider.

**Live Demo (GitHub Pages):** https://yanivshahar.github.io/gravity-playground/

## Features
- **12 Solar System Presets**: Pluto, Titan, Moon, Mercury, Mars, Uranus, Venus, Earth, Saturn, Neptune, Jupiter, and The Sun (`274 m/s²`), each with accurate surface gravity and custom sky/surface visuals.
- **6 Sci-Fi World Presets**: Pandora (*Avatar*, 0.80g), Arrakis (*Dune*, 0.90g), Miller's Planet (*Interstellar*, 1.30g with Gargantua black hole), Vulcan (*Star Trek*, 1.40g), Krypton (*DC*, 5.0g), and Planet Vegeta (*Dragon Ball*, 10.0g).
- **Logarithmic Gravity & Jump Power Sliders**: Smoothly dial surface gravity from `0.1` up to `300 m/s²` (`0.01g` – `30.6g`) and takeoff velocity (`2.0` – `8.0 m/s`) with live theoretical jump height, hang time, and weight readouts.
- **Toggleable Jump Boxes & Platforms**: Solid crates of varying heights (`0.35 m` up to `8.5 m`) you can jump onto and climb across.
- **Earth Comparison Ghost**: Watch a translucent 1g Earth stickfigure jump alongside you to immediately see how much higher or lower you jump.
- **Live Telemetry & Landmarks**: Real-time altitude, peak jump height, hang time, vertical speed, trajectory arc, and height landmarks (basketball hoop, giraffe, buildings, Statue of Liberty).
- **Zero Dependencies**: Pure HTML, CSS, and Canvas 2D — runs 100% client-side on any static host or GitHub Pages.

## Controls
- **Desktop**: `A` / `D` or `←` / `→` to move, `Space` / `W` / `↑` to jump, `R` to reset
- **Mobile & Touch**: Multi-touch `◀` / `▶` buttons on the left and `JUMP` on the right (or tap the canvas to jump)

## Running
Open `index.html` directly in your browser, or serve the folder with any static file server (e.g. `npx serve .` or `python -m http.server`).
