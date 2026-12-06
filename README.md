# Gravity Playground

An interactive visualization of planetary gravity where you control a stickfigure that can run and jump across different worlds in the Solar System — or dial in any custom gravity with a slider.

**Live Demo (GitHub Pages):** https://yanivshahar.github.io/gravity-playground/

## Features
- **10 Planetary Presets**: Pluto, Moon, Mercury, Mars, Uranus, Venus, Earth, Saturn, Neptune, and Jupiter, each with accurate surface gravity (`m/s²`), custom sky/surface visuals, and fun facts.
- **Custom Gravity & Jump Power Sliders**: Smoothly adjust surface gravity (`0.1` – `30.0 m/s²`) and takeoff velocity (`2.0` – `8.0 m/s`) with live theoretical jump height, hang time, and weight readouts.
- **Earth Comparison Ghost**: Watch a translucent 1g Earth stickfigure jump alongside you to immediately see how much higher or lower you jump.
- **Live Telemetry & Landmarks**: Real-time altitude, peak jump height, hang time, vertical speed, trajectory arc, and height landmarks (basketball hoop, giraffe, buildings, Statue of Liberty).
- **Zero Dependencies**: Pure HTML, CSS, and Canvas 2D — opens directly in any modern browser.

## Controls
- **Desktop**: `A` / `D` or `←` / `→` to move, `Space` / `W` / `↑` to jump, `R` to reset
- **Mobile & Touch**: Multi-touch `◀` / `▶` buttons on the left and `JUMP` on the right (or tap the canvas to jump)

## Running
Open `index.html` directly in your browser, or serve the folder with any static file server (e.g. `npx serve .` or `python -m http.server`).
