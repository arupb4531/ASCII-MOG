# ASCII MOG — Image to ASCII Art & Animation Studio

## Live Site

**[Open ASCII MOG Live: https://acii-mog.vercel.app](https://acii-mog.vercel.app)**

Try it directly in your browser—no installation, account, or sign-in required. Just open [https://acii-mog.vercel.app](https://acii-mog.vercel.app), drop or paste any image, tune the ASCII characters and animations, and export.

---

**ASCII MOG** (`ASCII MOG • Image to ASCII Studio`) is a zero-dependency, 100% browser-local creative studio that turns photos, illustrations, and graphics into full-color ASCII art and seamless animated loops.

Everything runs directly in your browser using vanilla HTML5, CSS3, Canvas 2D, and Web Media APIs—no backend servers, no external npm dependencies, no build step, no accounts, and no API keys. Your images never leave your device.

---

## Table of Contents

- [Live Site](#live-site)
- [About the Site](#about-the-site)
- [Features at a Glance](#features-at-a-glance)
- [How to Use ASCII MOG](#how-to-use-ascii-mog)
- [Workflows & Architecture](#workflows--architecture)
  - [1. User Creative Workflow](#1-user-creative-workflow)
  - [2. Internal Processing & Rendering Pipeline](#2-internal-processing--rendering-pipeline)
  - [3. Export Encoding Workflows](#3-export-encoding-workflows)
- [How It's Made (Technical Deep Dive)](#how-its-made-technical-deep-dive)
  - [Zero-Dependency Stack & Module Structure](#zero-dependency-stack--module-structure)
  - [Procedural Saturn Demo (`Art.demo`)](#procedural-saturn-demo-artdemo)
  - [ASCII Grid Conversion & 3×3 Supersampling (`Art.convert`)](#ascii-grid-conversion--3x3-supersampling-artconvert)
  - [Color Modes & Character Ramps](#color-modes--character-ramps)
  - [Animation Engine (`Art.render`)](#animation-engine-artrender)
  - [Client-Side Export Engines (`Export`)](#client-side-export-engines-export)
- [Project Structure](#project-structure)
- [Running Locally](#running-locally)
- [Deploying to Vercel](#deploying-to-vercel)
- [Browser Compatibility & Privacy](#browser-compatibility--privacy)
- [License](#license)

---

## About the Site

ASCII MOG was built to feel like a tactile, real-time studio rather than a bare text converter. Unlike basic ASCII generators that output monochrome text blocks with stretched proportions, ASCII MOG:

- **Preserves visual aspect ratios** by correcting for monospace glyph proportions (`0.57` row-to-column ratio).
- **Supersamples each character cell (`3×3`)** weighted by pixel opacity so anti-aliased edges and transparent PNGs/SVGs remain crisp.
- **Animates glyphs in real time** with 7 loopable motion and glitch effects, complete with interactive timeline scrubbing.
- **Exports everywhere**—from static high-DPI raster images (`PNG`, `JPG`, `WebP`) and crisp vector HTML/SVG to looping animated `GIF`s (via a built-in pure-JS GIF89a + LZW encoder) and `WebM`/`MP4` videos.

---

## Features at a Glance

| Category | Capabilities |
| :--- | :--- |
| **Input Sources** | Drag & drop, file browser, clipboard paste (`Ctrl+V` / `Cmd+V`), built-in procedural Saturn demo (`saturn.png`) |
| **Supported Formats** | `PNG`, `JPG`, `WebP`, `GIF` (loaded as still frame), `BMP`, `SVG` (up to `25 MB`; longest side auto-capped at `3200 px`) |
| **Color Modes** | `Original RGB`, `Grayscale`, `Terminal green`, `Amber`, `Cyberpunk` (`neon`), `Inverted` |
| **Character Sets** | `Standard` (` .:-=+*#%@`), `Fine detail` (` .'-,~:;=!*#$%@`), `Blocks` (` ░▒▓█`), `Binary` (` .01`), `Custom` (up to 64 chars) |
| **Rendering Tuning** | Character density (`32–240 cols`), Font size (`7–24 px`), Brightness (`-70` to `+70`), Contrast (`-70` to `+70`), Transparent output |
| **Preview Modes** | `ASCII`, `Original`, `Compare` (interactive split slider `0%–100%`), Full-screen stage |
| **Animation Effects** | `Still`, `Wave`, `Scanline`, `Glitch`, `Pulse`, `Scatter & reassemble`, `Decode` |
| **Animation Controls** | `Play`/`Pause`, Speed (`0.5×–2.0×`), Intensity (`10%–100%`), Timeline scrubber (`0.00 s` to loop duration) |
| **Export Formats** | `PNG`, `JPG`, `WebP`, `GIF` (animated or still), `Video` (`WebM` / `MP4`), `Plain text (.txt)`, `Colored HTML (.html)` |
| **Export Widths** | `480 px`, `720 px`, `960 px` (default), `1280 px`, `1920 px` (proportional height capped at `2160 px`) |

---

## How to Use ASCII MOG

### Step 1: Load a Source Image
- On startup, ASCII MOG automatically generates and displays the built-in **Saturn** demo (`saturn.png`).
- To use your own image:
  - **Drag and drop** an image file onto the **Source image** drop zone, **click** the drop zone to browse files, or **paste** an image directly from your clipboard (`Ctrl+V` / `Cmd+V`).
  - Click **Use demo** at any time to return to the Saturn demo.

### Step 2: Tune the ASCII Rendering
Use the **Rendering** panel on the left rail (click **Reset** to restore defaults):
1. **Color mode**: Choose `Original RGB` for full-color art, `Terminal green` or `Amber` for retro CRT aesthetics, `Cyberpunk` for magenta/violet highlights, `Grayscale`, or `Inverted`.
2. **Character set**: Pick a built-in ramp or select `Custom` to type your own characters ordered from darkest/emptiest to brightest/densest (e.g., ` .:-=+*#%@`).
3. **Character density (`32–240 cols`) & Font size (`7–24 px`)**: Higher density and smaller font sizes reveal finer photographic detail; lower density and larger fonts create bold, stylized poster art.
4. **Brightness & Contrast (`-70` to `+70`)**: Boost contrast to separate subjects from backgrounds before glyph quantization.
5. **Transparent output**: Check this to omit the `#090a0f` dark canvas background and reveal a checkerboard backdrop in the preview (supported in `PNG`, `WebP`, `GIF`, and `Colored HTML` exports).

### Step 3: Inspect with Live Preview & Compare
- Use the segmented control above the canvas to switch between:
  - **ASCII**: Rendered character artwork.
  - **Original**: Source image scaled to the stage.
  - **Compare**: Interactive split view with a **Compare split** slider (`0%–100%`) dividing Original and ASCII side-by-side.
- Click the **`⛶`** button in the bottom-right corner of the stage to enter **Full-screen** preview.

### Step 4: Add Motion (Optional)
In the **Animation** panel:
1. Choose an **Effect** (`Wave`, `Scanline`, `Glitch`, `Pulse`, `Scatter & reassemble`, or `Decode`). Playback starts automatically unless your OS has `prefers-reduced-motion` enabled.
2. Adjust **Speed** (`0.5×` to `2.0×`) and **Intensity** (`10%` to `100%`).
3. Use **Play / Pause** or drag the **Timeline** slider to scrub to an exact moment in the loop (helpful for capturing a specific glitch or scatter frame as a static PNG/WebP).

### Step 5: Export Your Artwork
In the **Export** panel:
1. Pick an **Output width** (`480` to `1920 px`). The exact pixel dimensions update dynamically in the panel header.
2. Pick a **Format**:
   - **PNG / JPG / WebP**: Captures the currently displayed frame/timeline phase. (`JPG` automatically uses an opaque `#090a0f` background.)
   - **GIF animation**: Exports a looping `GIF89a` (or 1-frame GIF when set to `Still`) with adaptive 256-color palette and optional transparency.
   - **Video**: Records one seamless loop in `WebM` (`VP9`/`VP8`) or `MP4` (where browser-supported) with an opaque background.
   - **Plain text (`.txt`)**: Exports the character grid as plain monospace text lines.
   - **Colored HTML (`.html`)**: Exports a standalone HTML file containing a crisp vector `<svg>` of colored `<text>` glyphs.
3. Click **Download**. For GIF and Video exports, live progress percentage is shown and a **Cancel** button lets you abort encoding at any time.

---

## Workflows & Architecture

### 1. User Creative Workflow

```mermaid
flowchart LR
    Input["1. Load Image<br/>Drop / Browse / Paste / Saturn Demo"] --> Tune["2. Tune Rendering<br/>Color, Ramp, Density, Font, Tone, Alpha"]
    Tune --> Inspect["3. Inspect Stage<br/>ASCII / Original / Compare Split / Fullscreen"]
    Inspect --> Animate["4. Animate (Optional)<br/>Effect, Speed, Intensity, Timeline Scrub"]
    Animate --> Export["5. Export<br/>PNG, JPG, WebP, GIF, Video, TXT, HTML"]
```

### 2. Internal Processing & Rendering Pipeline

```mermaid
flowchart TD
    Source["Source Input<br/>File / Clipboard / Art.demo()"] -->|Image.decode & cap <= 3200px| OffscreenSrc["Offscreen Source Canvas"]
    OffscreenSrc -->|Art.convert(source, settings)| SampleCanvas["3x3 Supersample Canvas<br/>(columns*3 x rows*3)"]
    SampleCanvas -->|Alpha-weighted average + Contrast/Brightness| Luma["Rec. 709 Luminance<br/>0.2126R + 0.7152G + 0.0722B"]
    Luma -->|Map to Ramp & Color Mode| Grid["Grid Object<br/>{ width, height, columns, rows, cells[], rowText[] }"]

    Grid --> StaticCache["effect === 'still'<br/>Cached in previewArt canvas"]
    Grid --> AnimLoop["effect !== 'still'<br/>rAF tick() -> phase 0..1 (>= 31ms)"]
    StaticCache --> PreviewCanvas["#preview Canvas (max 1080px wide)"]
    AnimLoop -->|Art.render(ctx, grid, settings, phase)| PreviewCanvas
```

### 3. Export Encoding Workflows

```mermaid
flowchart TD
    Click["Click Download<br/>Snapshot grid, settings, stillPhase + AbortController"] --> Type{Format}

    Type -->|TXT| TXT["grid.rowText.join('\\n') -> text/plain Blob"]
    Type -->|HTML| HTML["Export.html(): Escape chars -> Inline SVG <text> -> text/html Blob"]
    Type -->|PNG / JPG / WebP| Raster["Full-res Offscreen Canvas -> Art.render(..., stillPhase) -> canvas.toBlob(0.94)"]
    Type -->|GIF| GIF["Export.gif():<br/>1. Draw frame 0 -> Median-Cut 256 Palette<br/>2. Render 12..48 frames -> RGB555 LUT<br/>3. LZW compress (9..12 bit) -> GIF89a + NETSCAPE2.0"]
    Type -->|Video| Vid["Export.video():<br/>1. Probe MediaRecorder MIME (VP9/VP8/WebM/MP4)<br/>2. canvas.captureStream(24) @ 8 Mbps<br/>3. Step phase 0..1 at 24 fps -> Video Blob"]

    TXT & HTML & Raster & GIF & Vid --> Save["Export.save(blob, '<name>-ascii.<ext>')"]
```

For an even deeper code-level walkthrough, see **[docs/HOW_IT_WORKS.md](docs/HOW_IT_WORKS.md)**.

---

## How It's Made (Technical Deep Dive)

### Zero-Dependency Stack & Module Structure
ASCII MOG is written in pure standards-based **HTML5**, **CSS3**, and **ES2020+ JavaScript** split cleanly into three IIFE/controller scripts loaded with `defer`:
- **`dist/index.html`**: Accessible markup (`aria-pressed`, `role="status"`, `aria-label`, semantic `<aside>` rail and stage layout).
- **`dist/style.css`**: CSS custom properties, CSS Grid studio layout (`294px minmax(0, 1fr)` collapsing cleanly below `720px`), custom range sliders, `conic-gradient` transparency checkerboard, and `@media (prefers-reduced-motion: reduce)`.
- **`dist/art.js`**: Core image-to-ASCII conversion math, procedural Saturn generator, and phase-based glyph renderer (`Art` namespace).
- **`dist/export.js`**: Client-side raster, custom GIF89a/LZW, `MediaRecorder` video, and SVG/HTML serializers (`Export` namespace).
- **`dist/studio.js`**: State management, `ResizeObserver` responsive stage fitting, `loadSequence` async race guard, `requestAnimationFrame` animation loop, and `AbortController` export handling.

### Procedural Saturn Demo (`Art.demo`)
Instead of shipping a static PNG asset, the default Saturn artwork is **synthesized mathematically at runtime** on a `960 × 520` `ImageData` buffer:
- Rotates pixel coordinates by ~25° (`cos ≈ 0.906`, `sin ≈ 0.423`) and computes elliptical ring distance `Math.hypot(rx, ry * 3.55)`.
- Carves Cassini-like gaps (`ring` radii `252..263` and `309..315`), renders the back half of the rings (`ry < 0`), shades the illuminated planet sphere (`sphere < 151`) with latitude bands and deterministic bitwise hash grain, and overlays the front ring arc (`ry >= 0`) over a procedural starfield.

### ASCII Grid Conversion & 3×3 Supersampling (`Art.convert`)
1. **Dimension & Height Capping (`Art.dimensions`)**: Computes height from the selected output width (`480–1920 px`) and source aspect ratio, scaling both down if height exceeds `2160 px`.
2. **Font Metric Sizing**: Measures the advance width of `"M"` in `700 <fontSize>px "Cascadia Mono", Consolas, monospace`, clamps columns to `[1, min(density, floor(width / advance))]`, and computes `rows = clamp(round(columns * height / width * 0.57), 1, 300)`.
3. **3×3 Alpha-Weighted Supersampling**: Draws the source onto an offscreen canvas sized `(columns * 3) × (rows * 3)` with `imageSmoothingQuality = "high"`. Each cell averages 9 subpixels weighted by alpha (`a = alphaByte / 255`); cells with `alpha < 0.10` become spaces.
4. **Tone Mapping**:
   - Contrast factor: $c = \frac{100 + \text{contrast}}{100 - \text{contrast}}$
   - Adjusted channel: $\text{clamp}\big((v - 127.5) \cdot c + 127.5 + \text{brightness} \cdot 2.55,\ 0,\ 255\big)$
   - Rec. 709 luminance: $Y = 0.2126R + 0.7152G + 0.0722B$
   - Ramp index: $\lfloor (Y / 256) \cdot \text{ramp.length} \rfloor$

### Color Modes & Character Ramps
Non-space cells are transformed according to the active mode before being stored as `{ x, y, char, color, opacity, seed }`:
- `rgb`: Preserves original tone-adjusted `(R, G, B)`.
- `gray`: `(Y, Y, Y)`.
- `green`: `(0.33Y, Y, 0.52Y)`.
- `amber`: `(Y, 0.67Y, 0.28Y)`.
- `neon` (Cyberpunk): `(0.84Y + 0.16R, 0.31Y + 0.30G, 0.86Y + 0.14B)`.
- `invert`: `(255 - R, 255 - G, 255 - B)`.

### Animation Engine (`Art.render`)
Each loop spans `duration = 3 / speed` seconds (`1.5 s`–`6.0 s`) parameterized by normalized `phase ∈ [0, 1)`, `angle = 2π · phase`, `force = intensity / 100`, cosine easing `emergence = (1 - cos(angle)) / 2`, and quantized time slice `block = floor(phase * 24)`:
- **`wave`**: Sinusoidal horizontal & vertical ripple per row/column.
- **`scan`**: Travelling vertical dimming window across rows.
- **`glitch`**: Row-band horizontal tearing combined with deterministic `cell.seed` character swaps.
- **`pulse`**: Concentric radial opacity wave radiating from the canvas center.
- **`scatter`**: Cosine-eased particle dispersion and seamless reassembly at loop boundaries.
- **`decode`**: Sweeping decryption band replacing glyphs with scrambled ramp characters.

### Client-Side Export Engines (`Export`)
- **Custom Pure-JS GIF89a (`Export.gif`)**:
  - Computes an adaptive palette of up to **256 colors** (or 255 + transparent index `0`) using **Median-Cut color quantization** scored by `range * sqrt(count)` on 15-bit RGB555 buckets.
  - Uses an `Int16Array(32768)` lookup cache for fast nearest-color mapping across `12–48` frames (`~15 fps`).
  - Compresses pixel indices using a custom **variable-width (9–12 bit) LZW encoder** (`4096`-entry dictionary, Clear `256`, EOI `257`), writes `NETSCAPE2.0` looping metadata, and yields to the event loop between frames with `AbortSignal` support.
- **Video (`Export.video`)**: Probes `MediaRecorder.isTypeSupported` (`VP9`, `VP8`, `WebM`, `MP4`), streams the export canvas via `captureStream(24)` at `8 Mbps`, and steps `phase` over `duration`.
- **Colored HTML (`Export.html`)**: Serializes every non-space cell into an XML-escaped `<text>` node inside a responsive inline `<svg>`.

---

## Project Structure

```text
ascii-mog/
├── dist/                  # Deployable static web application
│   ├── index.html         # Studio HTML layout & controls
│   ├── style.css          # Dark theme, responsive grid & stage styling
│   ├── art.js             # Saturn demo, 3x3 supersampling converter & effect renderer
│   ├── export.js          # PNG/JPG/WebP, custom GIF89a/LZW, MediaRecorder video & HTML/SVG
│   └── studio.js          # UI controller, file/clipboard handling, playback & export manager
├── docs/
│   └── HOW_IT_WORKS.md    # Extended technical architecture & pipeline reference
├── .openai/
│   └── hosting.json       # Static hosting directory configuration (`dist`)
├── vercel.json            # Vercel zero-build static hosting config (`outputDirectory: "dist"`)
├── .gitignore             # Excludes `.vercel`, OS artifacts, and logs
├── LICENSE                # MIT License
└── README.md              # Full documentation, usage guide, workflows & deployment
```

---

## Running Locally

No installation or build step is needed:

1. **Direct file open**: Open [`dist/index.html`](dist/index.html) in any modern browser.
2. **Local HTTP server** (recommended):
   ```bash
   python -m http.server 8765 --directory dist
   ```
   Or with Node.js:
   ```bash
   npx serve dist -l 8765
   ```
   Then open `http://localhost:8765`.

---

## Deploying to Vercel

[`vercel.json`](vercel.json) is pre-configured with `"framework": null`, `"buildCommand": null`, and `"outputDirectory": "dist"`, so Vercel serves `dist/` directly at the root URL.

### Option 1: Vercel Dashboard (via GitHub)
1. Go to [vercel.com/new](https://vercel.com/new).
2. Import your `arupb4531/ASCII-MOG` GitHub repository.
3. Keep **Framework Preset** as `Other` (read automatically from `vercel.json`) and click **Deploy**.

### Option 2: Vercel CLI
```bash
npm i -g vercel
vercel --prod
```

---

## Browser Compatibility & Privacy

- **100% Local Processing**: No images, frames, or user data are ever uploaded to a server.
- **Video Export**: Requires browser support for `HTMLCanvasElement.prototype.captureStream` and `MediaRecorder` (`video/webm;codecs=vp9`, `vp8`, `video/webm`, or `video/mp4`). Browsers without `MediaRecorder` canvas support automatically disable the Video option while keeping GIF and all other formats active.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
