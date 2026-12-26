# CHRONOBLADE: ASTRAL RIFT

A real-time **3D Open Sky-Realm Action RPG** (inspired by **Genshin Impact** × **The Legend of Zelda**) built with TypeScript, **Three.js WebGL**, and procedural WebAudio synthesis — zero gacha, zero external CDNs, bundled into a single playable HTML file.

## Live Play
Play directly in the browser via GitHub Pages:
https://hwhbgty968-ai.github.io/chronoblade-astral-rift/

## Core 3D RPG & Visual Features
- **Real-Time 3D WebGL Sky-Bridge World (Three.js):**
  - Third-person 360° orbit camera looking across shattered cobblestone viaducts, floating ruined Romanesque arches, glowing carved floor runes, volcanic abyss spires, and the **Colossal Rotating Golden Astral Clockwork Portal** (`I–XII`).
  - Articulated 3D Kaelen wearing live cosmetic/real gear with crackling lightning chronoblades, twin flowing 3D luminous stardust scarves, custom 3-hit spinning combos, Active Gear Art leap-cleaves, and **3D Astral Paraglider Wings**.
- **Zelda × Genshin Exploration & Combat Mechanics:**
  - **Jump & Astral Paraglider (`Space` → `Space`):** Leap over shockwaves (`AERIAL LEAP DODGE!`) and glide across the sky-bridge using the **Circular Zelda Stamina Wheel**.
  - **Flurry Rush (`Shift`):** Close-call dodge beside incoming attacks slows enemies & projectiles to `0.25×` with 100% Crit Chance and `+45%` Attack Speed.
  - **Z-Target Lock-On (`X` / Middle-Click)** & **Genshin Circular Compass Minimap**.
- **360° Custom Armoury, Cosmetic Transmog, Hide-Armor, 22 Stats, 48 Honing Masteries & 8 Resonances (`I`):**
  - **Interactive 360° 3D Character Pedestal** right inside the Armoury modal (drag to spin Kaelen!).
  - **Cosmetic-Only Transmog** & **Hide Helm / Armor / Cloak / Weapon** toggles (unhooded windswept hair, minimalist dark tunic, concealed blade) while retaining 100% of stats & abilities.
  - **22 distinct gear stats**, **4 Active `[G]` Weapon Gear Arts**, **12 Passive Armor/Helm/Cloak Abilities**, **48 bespoke Honing Mastery techniques (Ranks 1–5)**, and **8 Cross-Gear Resonances** (including starter `Covenant Vanguard`).
- **Custom Bosses with 12 Signature Abilities, Skills & Ultimate Powers + Animated Cutscenes (`L`):**
  - **Verdant Colossus** (6 orbiting glowing cyan rune rings + cascading shoulder waterfalls): `Runic Ring Barrage`, `Sanctum Tidal Slam`, `Drowned Rune Geysers`, and Phase II+ Ultimate `Six-Ring Seal Prison`.
  - **Pyroclast**: `Seven-Crown Meteor Rain`, `Molten Crucible Cross`, `Cinder Vortex Nova`, and Ultimate `Caldera Cataclysm`.
  - **Aeternus**: `Seventh Hour Blink-Sever`, `Astrolabe Clockhand Sweep`, `Chrono-Fracture Rings`, and Ultimate `Frozen Second · World Stop`.
  - **Animated Ken Burns Cutscenes** with weather/stardust FX, boss power intel strips, interactive choices, and instant **Boss Trial** launches from the Title Screen or Lore Chronicles (`L`).

## Controls
- `WASD`: Move (camera-relative)
- `Mouse Drag` / `← →`: 360° Orbit Camera
- `Space` → `Space`: Jump & Deploy **Astral Paraglider**
- `Shift`: Sprint / **Flurry Rush Dodge**
- `Left Click` / `J`: 3-Hit Custom Blade Combo
- `Right Click` / `K`: Perfect Parry & Projectile Reflect
- `G`: Cast Equipped **Weapon Gear Art**
- `X` / `Middle Click`: Z-Target Lock-On
- `H`: Drink Crimson Astral Flask
- `1–6` / `Q E R F C V`: Cast Awakened Arcane Skills
- `E` / `Enter`: Interact with Shrines, Grimoires, Bazaar & Portals
- `I`: 360° 3D Custom Armoury, Transmog, Honing & Resonances
- `T` / `Tab`: Skill Mastery & Evolutions
- `L`: Lore Chronicles, Cutscenes & Boss Trials
- `Esc` / `P`: Pause

## Development
```bash
npm install
npm test
npm run build
```
