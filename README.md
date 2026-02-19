# PGI_EU2 – Truck Sim (three.js) Prototype

Small WebGL/three.js truck-driving prototype for the **EU2** project.

It runs directly in the browser (no bundler) using **ES modules + import maps**, and loads assets from `public/assets/`.

## What’s implemented

### Core gameplay
- **Driveable semi-truck** with acceleration/braking, steering, reverse, and basic vehicle dynamics.
- **Fixed-timestep update loop** (60 Hz) with an on-screen **FPS counter**.
- **Collisions / damage model** (truck health + cargo health + tyre (pneu) wear/health). Can trigger **game over**.
- **Fuel system** (fuel capacity + consumption over time).

### World / rendering
- **Three.js renderer** with shadows.
- Large **grass ground plane** with generated texture + normal map.
- **Road / object system** loaded from `MapConfig` (lots of GLB assets in `public/assets/models`).
- **Day / night cycle**.
- **Mountains/background** geometry around the map.

### UI / menus
- **Main Menu** (Play / How to play / Sound options).
- **Pause menu**.
- **HUD**: money, level, health bars, tyre status, speedometer, fuel.
- **Minimap**.
- **Mission UI** + menus (missions / progression).
- **Loading screen**.

### Audio
- **Sound manager** + **saved settings** in `localStorage` (enabled + master volume).

## Controls (default)

The project contains multiple UI screens; controls may vary slightly depending on which menu is open.

Typical in-game controls:
- **W / S**: accelerate / brake (or forward / reverse depending on current speed)
- **A / D**: steer left / right
- **Arrow keys**: also supported in many places
- **Space**: handbrake
- **Esc**: pause / open pause menu

Menu shortcuts:
- **Enter**: Play (on main menu)
- **H**: How to play (on main menu)
- **O**: Sound options (on main menu)

If some keys don’t respond, click the canvas once to ensure the page has focus.

## How to run (Windows, recommended)

### 1) Install dependencies
```cmd
npm install
```

### 2) Start a static server
This repo already has a start script:
```cmd
npm run start
```

### 3) Open the app
Open in your browser:
- `http://localhost:5173/public/index.html`

Important: opening `public/index.html` via `file://` usually **won’t work** because of ES modules/import maps.

## Project structure

- `public/` – static files served by the dev server
  - `public/index.html` – entry HTML (import maps)
  - `public/assets/` – models/sounds/textures
- `src/` – game code (ES modules)
  - `src/main.js` – boots the main menu and starts the game
  - `src/game.js` – main loop + renderer integration
  - `src/world/World.js` – world setup (ground, roads, objects, missions, UI, etc.)
  - `src/vehichle/Truck.js` – truck simulation (movement, fuel, damage, wheels)
  - `src/core/` – input, physics engine, scene, audio
  - `src/ui/` – HUD, menus, overlays

## Troubleshooting

- **Black screen / errors in console**: make sure you’re using the server URL, not `file://...`.
- **Models not loading (404)**: confirm you opened `.../public/index.html` and that the server root is the project root.
- **Very dark scene**: shadows are enabled; try adjusting lights (see world code) or verify your GPU/browser flags.
- **Audio doesn’t play**: browsers require a user interaction; click once in the page, then try enabling sound.

## Notes

- This is a prototype / school project codebase: expect rapid iteration and experimentation.
- Settings are stored in `localStorage` under `truckSimSettings.v1`.
