# Frog Eye — Specification

## Konzept

**Frogger — aus den Augen des Frosches.**

Der Spieler sieht die Welt durch Froschaugen: ein nahtloses ~300°-Panorama, scharf nur am Horizont, in dem Bewegung, nahende Gefahr und Beute hervortreten. Das klassische Frogger-Gameplay (Straße überqueren, Fluss überqueren, Ziel erreichen) bleibt erhalten — aber die First-Person-Perspektive und die biologisch korrekte Frosch-Optik machen jede Runde zu einem neuen Erlebnis.

---

## Frosch-Sehsystem → Spielmechanik

Wissenschaftliche Grundlagen mit Quellen: siehe [README.md](README.md#wie-ein-frosch-sieht--und-was-davon-im-spiel-steckt).

### 1. Gesichtsfeld: nahtloses Panorama
Froschaugen sitzen seitlich oben; jedes Auge sieht das eigene 180°-Halbfeld plus ~60° auf die Gegenseite (Leopardfrosch). Ergebnis: fast Rundumsicht mit breitem binokularem Feld vorne, kleiner toter Winkel hinten. Das Gehirn sieht **ein** Bild, nicht zwei.

**Im Spiel:** Eine Cubemap-Aufnahme am Froschauge, projiziert auf ±150° Azimut. Die Mitte ist vergrößert (linearer Anteil 40 %), die Peripherie kubisch gestaucht. Der Horizont liegt knapp über der Bildmitte. Die schwarzen Ränder links und rechts sind der tote Winkel.

### 2. Schärfe: keine Fovea, horizontaler Streifen
Amphibien haben keine Fovea, die Sehschärfe ist gering. Bei Kröten gibt es einen horizontalen *Visual Streak*.

**Im Spiel:** Mip-LOD der Cubemap abhängig vom Blickwinkel: am Horizont scharf, oben und unten unscharf, hinten unscharf, im binokularen Feld (±30°) etwas schärfer.

### 3. Netzhaut-Detektoren (Lettvin 1959)
Zellklassen für stehende Kontrastkanten, kleine bewegte konvexe Objekte („Bug Detector“), bewegte Kanten und Verdunkelung durch nahende große Objekte.

**Im Spiel:** Jede bewegte Entity schreibt in eine Detektor-Cubemap:
| Kanal | Bedeutung | Darstellung |
|-------|-----------|-------------|
| R | Bewegung | bewegte Objekte scharf, kontrastreicher |
| G | Looming (Time-to-Contact < 2,2 s, eigene Reihe voll, Nachbarreihe abgeschwächt) | dunkler, pulsierender orangefarbener Rand |
| B | Beute (Fliegen) | grünliches Leuchten |

Die statische Welt bleibt sichtbar (Kontrastkanten-Detektoren), aber flau und entsättigt. Die Detektoren sind zugleich die wichtigste Spielhilfe: Orange heißt „jetzt nicht springen“.

### 4. Farbe
Frösche haben rot- und blauempfindliche Zapfen (der Blau-Kanal ist empfindlicher) und zwei Stäbchentypen, mit denen sie selbst fast im Dunkeln Farben unterscheiden.

**Im Spiel:** Simulation mit lang- und kurzwelligen Zapfen (Machado-2009-Matrix, zu 75 % beigemischt), Blau ×1,15. Rot bleibt sichtbar.

### 5. Zeitliche Auflösung
Niedrigere Flimmerfusion als beim Menschen → 32 % Nachleuchten des Vorframes, abgeschaltet während eines Sprungs.

### 6. Landemarker
In 15 cm Augenhöhe sieht man den Boden so flach, dass Feldgrenzen kaum zu erkennen sind. Echte Frösche schätzen die Sprungdistanz im binokularen Feld; der Spieler bekommt Ringe über den vier Nachbarfeldern. Vorne hell, sonst blass. Farbe nach aktuellem Zustand: weiß = Boden, grün = trägt (Stamm, Schildkröte, freie Seerose), blau = Wasser.

### 7. Vergleichsmodus
Taste **V**: gleiche Cubemap, normale 84°-Perspektive, keine Froschfilter.

---

## Frogger-Gameplay

### Spielziel
Von der Startzone (Gras unten) über die Straße, durch den Fluss, zu den Ziel-Slots (Seerosenfelder oben) — 5 Slots füllen = Level gewonnen.

### Spielfeld (aus Frosch-Sicht: Straße liegt VOR ihm)
```
[Ziel-Seerosenfelder]     ← Reihen 13–15 (Gras)
[Fluss: Stämme, Schildkröten]  ← Reihen 7–12
[Mittleres Gras]          ← Reihe 6
[Straße: Autos, Lkws]    ← Reihen 1–5
[Startzone Gras]          ← Reihe 0  ← Frosch startet hier
```

### Steuerung
| Aktion | Input |
|--------|-------|
| Vorwärts springen | W / Pfeil-Oben |
| Rückwärts springen | S / Pfeil-Unten |
| Links springen | A / Pfeil-Links |
| Rechts springen | D / Pfeil-Rechts |
| Zunge (Fliege fangen) | Leertaste / Tippen |
| Frosch-/Menschenaugen | V |
| Detektor-Debug | B |

### Hindernisse & Plattformen
| Objekt | Zone | Verhalten |
|--------|------|-----------|
| Auto | Straße | fährt horizontal, tötet bei Berührung |
| Lkw | Straße | breiter, langsamer |
| Baumstamm | Fluss | trägt den Frosch, bewegt sich |
| Schildkröte | Fluss | taucht periodisch unter → Frosch ertrinkt |
| Krokodil | Fluss | tötet bei Berührung, Looming-Warnung |
| Fliege | überall | Beute: +25 Punkte, +5 s |
| Seerose (Ziel) | Oben | Ziel-Slot, muss leer sein |

### Kamera-Verhalten (First-Person)
- Augenpunkt 0,15 Einheiten über der Standfläche (auf Stämmen/Schildkröten höher)
- Sprung: Bogen, kurzer Lande-Dip
- Atmung (nur vertikal, dezent): Kehlpumpen ~2 Hz (±0,002), alle ~4 s ein Lungenatemzug (+0,01); nach schnellen Hüpfern beschleunigt; aus während Sprung und auf dem Fluss
- Blickrichtung fix nach vorn (Richtung Ziel); dank Panorama ist Drehen unnötig
- Frosch-Körper nicht sichtbar, nur die Zunge

### Scoring
- Pro neu erreichter Reihe: +10 Punkte (Hin-und-her-Hüpfen zählt nicht)
- Fliege gefangen: +25 Punkte, +5 s
- Ziel-Slot erreicht: +50 Punkte + 2 × Restsekunden
- Alle 5 Slots: Level-Up, alles 20 % schneller
- Zeitlimit pro Leben: 60 Sekunden (Countdown oben)

### Leben
3 Leben. Verlust bei:
- Überfahren (Straße)
- Im Fluss ertrunken (kein Stamm / Schildkröte taucht)
- Zeit abgelaufen
- Vom Stamm aus dem Spielfeld getragen
- Vom Krokodil erwischt

---

## Technische Architektur

### Stack
- **Three.js** — 3D Rendering, PBR-Materialien, Sky-Addon, PMREM-Umgebungslicht
- **Vanilla JavaScript (ES Modules)** — kein Framework
- **Vite** — Dev-Server + Build; **Vitest** — Tests; **ESLint** — `eslint.config.js`
- **Poppins** (`@fontsource/poppins`, lokal) — Logo, Texte, Score

### Dateistruktur
Siehe Modultabelle in [AGENTS.md](AGENTS.md).

### Vision-Rendering-Pipeline
```
Szene → HDR-Cubemap 512² am Froschauge (Shadow-Map 1× pro Frame)
Bewegte Entities → Detektor-Cubemap 256² (Masken-Materialien, Layer 2)
  ↓
Composite-Shader → HalfFloat-Target (Ping-Pong mit Vorframe)
  Panorama-Projektion · Schärfe-LOD · Farbsimulation · Detektoren · Nachleuchten
  ↓
Output-Quad: ACES-Tone-Mapping + sRGB → Bildschirm
```

### Art Style: realistisch, ohne Bilddateien
- PBR: `MeshStandardMaterial` / `MeshPhysicalMaterial` (Autolack mit Clearcoat, Glas, spiegelndes Wasser)
- Prozedurale Canvas-Texturen: Asphalt, Erde, Rinde, Beton
- Himmel: Three.js `Sky` mit Wolken, daraus Umgebungslicht; Sonne mit weichen Schatten
- Instanziertes Gras mit Wind-Shader, Farbvariation, trockene Halme, Gänseblümchen/Löwenzahn
- Bäume: verzweigter Stamm + Krone aus Blatt-Karten (Alpha-Test), drei Arten (Laubbaum, Pappel, Birke) plus Büsche, als InstancedMesh
- Fahrzeuge: extrudierte Seitenprofile mit Radkästen, verglaste Kabine, Speichenfelgen, Spiegel, Grill, Kennzeichen; Limousine, Kompakter, SUV, Koffer-Lkw mit Rippen und Tank
- Plattformen: Baumstamm mit Moos und Jahresringen, Schildkröten mit Schildmuster, prozedural geformtes Krokodil mit Schuppen, Rückenhöckern, Zähnen und Schlitzpupillen
- Wasser: Spiegelung, bei flachem Blickwinkel auf den Himmel über dem Horizont begrenzt
- Ziel: Seerosenblätter mit Blüten; besetzte Slots zeigen einen sitzenden Frosch
- Welt seitlich weit über das Spielfeld hinaus (Wrap bei ±42), damit im Panorama nichts aufploppt

---

## Code-Stil

- **Kurze Funktionen**: max. ~20 Zeilen, eine Aufgabe
- **Pure functions** wo möglich, Seiteneffekte explizit
- **ES Modules**: named exports, kein Default-Export-Chaos
- **Keine Kommentare für Offensichtliches**: nur wenn das *Warum* nicht klar ist
- **Naming**: `camelCase` Vars/Funktionen, `PascalCase` Klassen, `UPPER_SNAKE` Konstanten
- **Keine globalen Variablen**: alles in Modulen gekapselt
- **ESLint**: `eslint:recommended`, `prefer-const`, `no-var`, `no-unused-vars`

---

## Milestones

| # | Milestone | Deliverable |
|---|-----------|-------------|
| 1 | Setup | Vite + ESLint + Three.js, leere Szene im Browser |
| 2 | Welt | Spielfeld-Raster, Straße + Fluss + Ziel sichtbar |
| 3 | Frosch | Frosch springt grid-basiert, Kamera springt mit |
| 4 | Verkehr | Autos + Lkws fahren, Kollision = Tod |
| 5 | Fluss | Stämme + Schildkröten, Frosch mitreißen, Ertrinken |
| 6 | Ziel | Ziel-Slots, Gewinn-Check, Level-Up |
| 7 | Vision ✓ | Fisheye-Shader + Farbshift (in M11 durch Panorama ersetzt) |
| 8 | Motion Mask ✓ | Statische Objekte dämpfen (in M11 zu Detektor-Kanälen erweitert) |
| 9 | HUD & Screens ✓ | Timer, Punkte, Leben, Game Over |
| 10 | Polish ✓ | Fahrzeuge/Plattformen detailliert, Sound, Touch |
| 11 | Realismus + Gameplay ✓ | Panorama-Froschauge, Detektor-Kanäle, PBR-Welt, Fliegen + Zunge, Poppins, Frosch-Leben |
| 12 | Detail-Realismus ✓ | Fahrzeugprofile, Blatt-Karten-Bäume, Krokodil/Schildkröten/Stämme, Gras + Blumen |
