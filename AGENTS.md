# AGENTS.md — Frog Eye

Frogger-Klon, gespielt aus der First-Person-Perspektive eines Frosches mit biologisch motivierter Frosch-Optik.

## Stack
- **Three.js** (npm, ES Modules) — 3D Szene, PBR (`MeshStandard/Physical`), Sky-Addon + PMREM-Umgebungslicht
- **Vite** — Dev-Server (`npm run dev`) und Build (`npm run build`)
- **ESLint** — `npm run lint` — flat config (`eslint.config.js`), prefer-const, no-var

## Modulstruktur

| Pfad | Verantwortung |
|------|--------------|
| `src/main.js` | Bootstrap, Game-State, Loop, Input-Handler |
| `src/scene.js` | Renderer (ACES, PCF-Schatten, Shadow-Map 1×/Frame), Sky + Umgebungslicht, Sonne |
| `src/input.js` | WASD/Pfeile = hüpfen (absolut), Leertaste = Zunge, V = Frosch/Mensch, B = Detektor-Debug |
| `src/frog/frog.js` | Grid-Position, Sprung-Logik, `surfaceHeight` (auf Stämmen höher) |
| `src/frog/frogCamera.js` | Augenpunkt (Position, Heading, Lande-Dip) — keine Kameras mehr |
| `src/frog/hopTargets.js` | Landemarker über den 4 Nachbarfeldern (weiß Boden, grün Stamm/Seerose, blau Wasser) |
| `src/frog/tongue.js` | Zungen-Animation (raus ~70 ms, zurück ~110 ms) |
| `src/vision/frogEyePass.js` | Cube-Capture → Panorama-Shader (siehe unten) → Tone-Mapping |
| `src/vision/motionMask.js` | Layer 1/2 + Detektor-Registry (Masken-Materialien pro Entity) |
| `src/vision/threat.js` | Looming (Time-to-Contact) → Detektor-G-Kanal |
| `src/world/environment.js` | Terrain (mit Fluss-Lücke) + instanziertes Gras mit Wind |
| `src/world/scenery.js` | Bäume (Stamm + Blatt-Karten, InstancedMesh), Büsche, Schilf außerhalb des Spielfelds |
| `src/world/road.js` | Straße (160 breit) + Verkehr, Wrap bei ±42 |
| `src/world/river.js` | Spiegelndes Wasser (Reihen 7–13) + Plattformen |
| `src/world/vehicle.js` | Auto (3 Modelle) / Lkw aus extrudierten Seitenprofilen; Länge + Hitbox in `userData` |
| `src/world/platform.js` | Baumstamm (Moos, Jahresringe), Schildkröten-Trio (Sink-Zyklus), prozedurales Krokodil |
| `src/world/goal.js` | 5 Seerosen-Slots, sitzender Frosch bei Treffer |
| `src/world/flies.js` | Fliegen (Beute), Fang-Reichweite |
| `src/ui/hud.js`, `screens.js`, `minimap.js` | HUD, Start/Game-Over/Level-Up, Toast + Todes-Flash |
| `src/utils/textures.js` | Prozedurale Canvas-Texturen (Asphalt, Erde, Rinde, Beton) |
| `src/utils/constants.js`, `collision.js` | Konstanten, Grid-Kollision |

## Konventionen
- **ES Modules only** — kein CommonJS, kein Default-Export-Chaos
- **Named exports** aus jedem Modul
- **Kurze Funktionen** — max. ~20 Zeilen, eine Aufgabe
- **Kein Kommentar** für Offensichtliches — nur für nicht-offensichtliche Entscheidungen
- **Realistischer Look**: PBR-Materialien, prozedurale Canvas-Texturen (keine Bilddateien); `flatShading` nur für Laub/Schuppen
- **Grid-System**: Frosch bewegt sich in ganzen Feldern (1 Feld = 1 Three.js-Unit)
- Temporärer Code in `main.js` ist mit `// Temp:` markiert und wird in späteren Milestones ersetzt

## Frosch-Vision (biologisch begründet)
Ein Panorama statt zwei Kamerabilder (Frösche sehen nahtlos ~330°, binokular ~60° vorne):
1. Szene → HDR-Cubemap am Froschauge (`CubeCamera`, 512²)
2. Bewegte Entities → Detektor-Cubemap (256²): R = Bewegung, G = Looming/Gefahr, B = Beute ("Bug Detector", Lettvin 1959)
3. Composite-Shader: ±150° Azimut (Mitte vergrößert, Peripherie gestaucht), keine Fovea → Schärfe nur im horizontalen Streifen (Mip-LOD), statische Welt flau, Bewegung scharf, L/S-Zapfen-Farbsimulation (rot ist sichtbar!), Nachleuchten (niedrige Flimmerfusion), Rand = toter Winkel hinten
4. Output-Quad: ACES + sRGB
Taste **V** vergleicht mit Menschenaugen, **B** zeigt die rohen Detektor-Kanäle.

## Aktueller Stand
- **Milestone 1 ✓**: Vite + ESLint + Three.js läuft
- **Milestone 2 ✓**: Spielfeld — Gras, Straße (Curbs + Dashes), Fluss (animiert), Seerosen-Slots
- **Milestone 3 ✓**: Frosch springt grid-basiert; Kamera dreht sich mit `facingAngle`; W=springen, A/D=drehen
- **Milestone 4 ✓**: 11 Fahrzeuge fahren, wrappen, töten den Frosch; Pool, Kollision, Leben
- **Dual-Eye Vision**: (ersetzt durch Panorama in M11)
- **Milestone 5 ✓**: Plattformen (Log/Turtle/Croc), Schildkröten-Sink-Zyklus, `frog.worldX` für Drift, Ertrinken
- **Milestone 6 ✓**: Ziel-Slots, Score (+10/+50), Level-Up (Speed ×1.25), filledSlots State
- **Milestone 7 ✓**: Fisheye-Shader — Barrel-Distortion + Farbshift (custom FBO, kein EffectComposer)
- **Milestone 8 ✓**: Motion Mask — Layer 1/2, statische Welt gedämpft (seit M11 via Detektor-Cubemap)
- **Milestone 9 ✓**: HUD (Score/Leben/Level/Timer), Minimap, Game-End-Logic
- **Milestone 10 ✓**: Detaillierte Fahrzeuge/Plattformen
- **Milestone 12 ✓**: Detail-Realismus (Fahrzeugprofile, Blatt-Karten-Bäume, Krokodil, Gras + Blumen), weiße Frosch-Icons im HUD
- **Milestone 11 ✓**: Realismus + Gameplay — Panorama-Froschauge, Detektor-Kanäle, PBR-Welt mit Himmel/Gras/Bäumen/Spiegelwasser, Fliegen + Zunge (+25 Punkte, +5 s), absolute Hüpf-Steuerung, Punkte nur für neue Bestreihe

## Wichtige Spielfeld-Zahlen (aus `constants.js`)
- Rasterbreite: 13 Felder
- Reihen gesamt: 16 (0 = Start, 15 = Ziel-Gras)
- Straße: Reihen 1–5
- Mittleres Gras: Reihe 6
- Fluss: Reihen 7–12
- Ziel: Reihen 13–15 (5 Slots)
