# Frog Eye

Frogger — aus den Augen des Frosches.

Du hockst knapp über dem Asphalt, siehst fast rundherum, aber kaum etwas scharf. Was stillsteht, verschwimmt; was sich bewegt, springt ins Auge. Überquere die Straße, reite über den Fluss, fang Fliegen mit der Zunge — und erreiche die Seerosen.

![Frog Eye — Blick von der Straße: nahende Autos glühen orange, eine Fliege leuchtet grünlich](docs/screenshot.jpg)

*Mitten auf der Fahrbahn: Autos, die auf den Frosch zufahren, pulsieren orange (Looming-Detektor). Der Lkw in der Mitte fährt vorbei und zieht eine Spur nach (niedrige Flimmerfusion). Oben links leuchtet eine Fliege (Bug-Detektor). Am Horizont ist das Bild am schärfsten, darüber und darunter verschwimmt es.*

## Setup

```bash
npm install
npm run dev
```

Dann [http://localhost:5173](http://localhost:5173) öffnen.

## Steuerung

| Taste | Aktion |
|-------|--------|
| W / ↑ | nach vorn hüpfen |
| S / ↓ | zurück hüpfen |
| A / ← | nach links hüpfen |
| D / → | nach rechts hüpfen |
| Leertaste | Zunge — Fliege fangen (+25 Punkte, +5 s) |
| V | Froschaugen ↔ Menschenaugen |
| B | Debug: rohe Netzhaut-Detektoren anzeigen |
| Touch | wischen = hüpfen, tippen = Zunge |

Schwebende Ringe markieren die Landefelder (vorne hell, seitlich/hinten blass): **weiß** = Boden, **grün** = Stamm, Schildkröte oder freie Seerose, **blau** = offenes Wasser.

Punkte: +10 pro neu erreichter Reihe, +50 (plus Zeitbonus) pro besetzter Seerose. Fünf Seerosen = Level-Up, alles wird 20 % schneller. Drei Leben, 60 Sekunden pro Leben.

## Wie ein Frosch sieht — und was davon im Spiel steckt

| Befund | Im Spiel |
|--------|----------|
| **Fast Rundumsicht.** Die Augen sitzen seitlich oben am Kopf. Beim Leopardfrosch deckt jedes Auge auf Bodenhöhe das gesamte eigene 180°-Halbfeld ab und reicht noch ~60° auf die Gegenseite — vorne überlappen beide Augen also deutlich, hinten bleibt nur ein kleiner toter Winkel [1]. | Ein einziges, nahtloses Panorama über ±150°. Die Mitte ist vergrößert, die Peripherie gestaucht; der schwarze Rand links und rechts ist der tote Winkel hinter dem Kopf. |
| **Keine Fovea, geringe Schärfe.** Amphibien haben keine Sehgrube; ihr Sehfeld ist lichtempfindlich, aber unscharf [2]. Bei Kröten (*Bufo*) ist ein horizontaler *Visual Streak* belegt — ein Band dichterer Ganglienzellen entlang des Horizonts [3]. | Schärfe hängt vom Blickwinkel ab: am besten am Horizont, etwas besser im binokularen Feld vorne, deutlich unschärfer nach oben, unten und hinten. |
| **Bug-Detektoren.** Lettvin, Maturana, McCulloch & Pitts (1959) fanden in der Frosch-Netzhaut Zellklassen für stehende Kontrastkanten, für **kleine, konvexe, bewegte Objekte** („Bug Detector“), für bewegte Kanten und für **Verdunkelung durch große nahende Objekte** [4][5]. Stillstehende Beute löst keinen Fangreflex aus [6]. | Drei Detektor-Kanäle: *Bewegung* (bewegte Objekte werden scharf), *Looming* (nahende Autos und das Krokodil werden dunkler und pulsieren orange) und *Beute* (Fliegen leuchten grünlich). Die statische Welt bleibt sichtbar, aber flau und entsättigt. |
| **Farbsehen — auch Rot.** Frösche haben rot- und blauempfindliche Zapfen, wobei der Blau-Kanal empfindlicher ist als der Rot-Kanal [7]. Dazu kommen zwei Stäbchentypen, mit denen sie selbst an der absoluten Sehschwelle Blau von Grün unterscheiden — Farbsehen fast im Dunkeln [7][8]. | Farbsimulation mit lang- und kurzwelligen Zapfen (Rot-Grün-Unterscheidung schwächer, Rot bleibt aber sichtbar), Blau leicht betont. Die frühere Annahme „Frösche sehen kein Rot“ war falsch und ist entfernt. |
| **Langsames Sehen.** Frösche verarbeiten schnelle Helligkeitswechsel schlechter als Menschen. | Leichtes Nachleuchten: schnelle Fahrzeuge ziehen Schlieren. Während eines Sprungs ist es abgeschaltet, damit das Bild nicht verschmiert. |
| **Zungenschlag.** Die Zunge schnellt in Sekundenbruchteilen heraus und zurück. | Raus in ~70 ms, zurück in ~110 ms. |

**Vereinfachungen.** Die Augenhöhe ist für die Spielbarkeit höher als bei einem echten Frosch. Die Detektor-Farben (Orange, Grün) sind eine Darstellung dessen, worauf das Froschhirn anspringt, nicht dessen, was der Frosch „sieht“. Den Visual Streak habe ich für Kröten belegt gefunden und auf Frösche übertragen.

### Quellen

1. Weber, Waldeck & Gruberg: *Seeing beyond the midline — the role of the contralateral isthmotectal projection in the leopard frog.* Visual Neuroscience. [cambridge.org](https://www.cambridge.org/core/journals/visual-neuroscience/article/seeing-beyond-the-midline-the-role-of-the-contralateral-isthmotectal-projection-in-the-leopard-frog/D707E0F08BBF8950286EDF838E423AC9)
2. *Comparative Physiology of Vision — Amphibians.* Evergreen State College. [archives.evergreen.edu](https://archives.evergreen.edu/webpages/curricular/2011-2012/m2o1112/web/amphibians.html)
3. *Morphological characterization and distribution of displaced ganglion cells in the anuran retina.* Visual Neuroscience. [cambridge.org](https://www.cambridge.org/core/journals/visual-neuroscience/article/morphological-characterization-and-distribution-of-displaced-ganglion-cells-in-the-anuran-retina/E516B005FAAD6361537C4CF8989C288D)
4. Lettvin, Maturana, McCulloch & Pitts (1959): *What the Frog's Eye Tells the Frog's Brain.* Proc. IRE. [PDF](https://labs.la.utexas.edu/gilden/files/2016/04/WhatTheFrogsEyeTellsTheFrogsBrain.pdf)
5. *Perception Lecture Notes: Bug Detectors.* NYU. [cns.nyu.edu](https://www.cns.nyu.edu/~david/courses/perception/lecturenotes/brain/lettvin.html)
6. *Inf1 CG — The frog's eye.* University of Edinburgh. [inf.ed.ac.uk](https://www.inf.ed.ac.uk/teaching/courses/inf1-cg/lectures/6)
7. Yovanovich et al. (2017): *The dual rod system of amphibians supports colour discrimination at the absolute visual threshold.* Phil. Trans. R. Soc. B. [PMC5312016](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5312016/)
8. Natural History Museum (2018): *The secrets of frog vision are finally being revealed.* [nhm.ac.uk](https://www.nhm.ac.uk/discover/news/2018/august/the-secrets-of-frog-vision-are-finally-being-revealed.html)

## Entwicklung

```bash
npm run lint    # ESLint
npm test        # Vitest
npm run build   # Produktions-Build → dist/
```

Im Dev-Modus steht in der Browser-Konsole `window.__frogEye` bereit (Frosch, Entities, `setInvulnerable(true)`).

Schrift: [Poppins](https://fonts.google.com/specimen/Poppins) (OFL), lokal eingebunden über `@fontsource/poppins` — keine Anfragen an Google zur Laufzeit.

Architektur und Konventionen: [AGENTS.md](AGENTS.md) · Spieldesign und Vision-System: [SPEC.md](SPEC.md)
