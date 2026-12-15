# How ASCII MOG Works — Architecture & Workflow Documentation

This document explains the internal architecture, data flow, rendering mathematics, animation system, and client-side export pipelines of **ASCII MOG**.

---

## 1. Module Architecture

ASCII MOG is built as a zero-dependency static web application in `dist/` using three decoupled vanilla JavaScript modules loaded with `defer` in [`dist/index.html`](../dist/index.html):

| File | Responsibility | Public API / Exports |
| :--- | :--- | :--- |
| [`dist/index.html`](../dist/index.html) | Semantic UI layout, studio panels, accessibility attributes (`aria-pressed`, `role="status"`), and controls | DOM elements bound by `studio.js` |
| [`dist/style.css`](../dist/style.css) | Dark-mode design tokens, responsive grid (`294px minmax(0,1fr)` collapsing at `<= 720px`), checkerboard alpha grid, and `prefers-reduced-motion` | Pure CSS |
| [`dist/art.js`](../dist/art.js) | Procedural Saturn demo, aspect-corrected ASCII grid conversion (`3×3` supersampling), color transforms, and frame renderer | `Art.background`, `Art.font`, `Art.demo`, `Art.convert`, `Art.render` |
| [`dist/export.js`](../dist/export.js) | Raster blob encoding, pure-JS `GIF89a` encoder (Median-Cut + LZW), `MediaRecorder` video capture, SVG/HTML serializer, and file download helper | `Export.canvasBlob`, `Export.gif`, `Export.video`, `Export.videoMime`, `Export.html`, `Export.save` |
| [`dist/studio.js`](../dist/studio.js) | Central UI controller: input ingestion, state reading, preview caching, `requestAnimationFrame` playback loop, and cancellable export orchestration | Top-level script |

---

## 2. End-to-End Application Workflow

```mermaid
flowchart TD
    Start([Page Load]) --> Init["studio.js initializes canvas & detects Export.videoMime()"]
    Init --> Demo["showDemo() calls Art.demo() -> 960x520 Saturn canvas"]

    UserInput["User Input<br/>File Picker / Drag & Drop / Clipboard Paste"] --> Validate["upload(file)<br/>Check <= 25 MB & valid image MIME/ext"]
    Validate --> Decode["Image.decode() -> offscreen canvas<br/>Downscale if max(w, h) > 3200 px"]
    Decode --> UseSource["useSource(canvas, name, w, h)"]
    Demo --> UseSource

    UseSource --> Refresh["refresh(rebuild = true)"]
    ControlChange["Any Rendering / Size Control Input"] -->|rAF debounce| Refresh

    Refresh --> Convert["Art.convert(source, settings)<br/>Build grid: cells[] & rowText[]"]
    Convert --> PreviewSetup["Resize preview, previewArt & original canvases<br/>(preview width capped at 1080 px)"]
    PreviewSetup --> Paint["paint() -> Art.render() or drawImage(previewArt)"]

    AnimChange["Effect / Play / Timeline Scrub"] --> Playback["requestAnimationFrame tick()<br/>phase = (phase + elapsed / duration) % 1<br/>Throttle paint to ~32 fps (>= 31 ms)"]
    Playback --> Paint

    ExportClick["Download Button"] --> Snapshot["Snapshot grid, settings, stillPhase<br/>Create AbortController"]
    Snapshot --> RouteFormat{Selected Format}
    RouteFormat -->|txt| TxtExport["Join grid.rowText with newline"]
    RouteFormat -->|html| HtmlExport["Export.html(): inline SVG <text> per cell"]
    RouteFormat -->|png / jpg / webp| RasterExport["Art.render(..., stillPhase) -> Export.canvasBlob()"]
    RouteFormat -->|gif| GifExport["Export.gif(): Median-Cut palette + LZW -> GIF89a"]
    RouteFormat -->|video| VideoExport["Export.video(): captureStream(24) + MediaRecorder"]

    TxtExport --> Save["Export.save(blob, '<stem>-ascii.<ext>')"]
    HtmlExport --> Save
    RasterExport --> Save
    GifExport --> Save
    VideoExport --> Save
```

---

## 3. Image Ingestion & Procedural Demo (`studio.js` & `art.js`)

### 3.1 Built-in Saturn Demo (`Art.demo()`)
On initial load (or when clicking **Use demo**), `Art.demo()` synthesizes a `960 × 520` image directly into a `Uint8ClampedArray` via `ctx.createImageData(960, 520)` without fetching external assets:
- **Coordinate rotation**: Tilts pixel coordinates `(px, py)` around `(477, 257)` into `(rx, ry)` (`cos ≈ 0.906`, `sin ≈ 0.423`).
- **Elliptical rings**: Computes ring radius `Math.hypot(rx, ry * 3.55)` between `167` and `347`, carving out Cassini-style divisions at `252..263` and `309..315`.
- **Back-to-front depth layering**: Draws the upper ring half (`ry < 0`), then the shaded planet sphere (`sphere < 151`) with atmospheric latitude banding and deterministic bitwise noise (`((x * 73856093) ^ (y * 19349663)) >>> 0`), and finally the foreground ring half (`ry >= 0`).
- **Starfield & haze**: Adds an exponential atmospheric glow and deterministic stars wherever `seed % 2801 === 0`.

### 3.2 User Uploads & Clipboard Paste (`upload(file)`)
1. **Validation**: Rejects files over `25 MB` (`25 * 1024 * 1024` bytes) or files that neither have an `image/*` MIME type nor match `.jpg/.jpeg/.png/.webp/.bmp/.gif/.svg`.
2. **Race-condition guard**: Increments `loadSequence` before async `image.decode()`. If the user drops another file or clicks **Use demo** while decoding is in flight, stale completions abort silently.
3. **Dimension normalization**: Caps the longest side of the source image to `3200 px` (`scale = Math.min(1, 3200 / Math.max(rawWidth, rawHeight))`) on an offscreen `<canvas>`, then revokes the temporary object URL in `finally`.
4. **Animated GIF uploads**: Browsers draw the first frame onto the offscreen `<canvas>`, and `studio.js` notifies the user that the GIF was loaded as a still frame ready for built-in motion effects.

---

## 4. ASCII Conversion Pipeline (`Art.convert`)

Every time source media or rendering parameters change, `Art.convert(source, settings)` converts the image into a lightweight renderable `grid` object:

### Step 1: Output Dimensions (`Art.dimensions`)
- Computes proportional height from `settings.size` (`480`, `720`, `960`, `1280`, or `1920` px) and the source aspect ratio.
- If `height > 2160`, scales both `width` and `height` down by `2160 / height` so extreme portrait images stay within a `2160 px` vertical ceiling.

### Step 2: Character Grid Geometry
- Measures the advance width of `"M"` using `700 <fontSize>px "Cascadia Mono", Consolas, monospace`.
- Calculates columns and aspect-corrected rows:
  - `columns = Math.max(1, Math.min(settings.density, Math.floor(width / advance)))`
  - `rows = clamp(Math.round(columns * height / width * 0.57), 1, 300)`
  - The `0.57` factor compensates for monospace characters being taller than they are wide, preserving the original visual aspect ratio.

### Step 3: 3×3 Alpha-Weighted Supersampling
- Creates a sampling canvas of size `(columns * 3) × (rows * 3)` with `ctx.imageSmoothingQuality = "high"` and draws `source` onto it.
- For each `(x, y)` cell, averages the `3 × 3 = 9` subpixels weighted by their normalized alpha (`a = data[i + 3] / 255`):
  - If cumulative subpixel alpha `alpha < 0.10`, the cell is emitted as `" "` in `rowText` and omitted from `cells[]`.

### Step 4: Contrast, Brightness, Luminance & Ramp Mapping
- **Contrast & Brightness**:
  - `contrast = (100 + settings.contrast) / (100 - settings.contrast)` (handles `settings.contrast` from `-70` to `+70`).
  - `adjust(v) = clamp((v - 127.5) * contrast + 127.5 + settings.brightness * 2.55) | 0`
- **Rec. 709 Luminance**:
  - `luma = 0.2126 * r + 0.7152 * g + 0.0722 * b`
- **Character Ramp Selection**:
  - `standard`: `" .:-=+*#%@"`
  - `fine`: `" .'-,~:;=!*#$%@"`
  - `blocks`: `" ░▒▓█"`
  - `binary`: `" .01"`
  - `custom`: User string (falls back to `standard` if empty)
  - `char = ramp[Math.floor(luma / 256 * ramp.length)]`
- **Color Modes**:
  - `rgb`: Adjusted `(r, g, b)`
  - `gray`: `(luma, luma, luma)`
  - `green`: `(luma * 0.33, luma, luma * 0.52)`
  - `amber`: `(luma, luma * 0.67, luma * 0.28)`
  - `neon`: `(luma * 0.84 + r * 0.16, luma * 0.31 + g * 0.30, luma * 0.86 + b * 0.14)`
  - `invert`: `(255 - r, 255 - g, 255 - b)`

### Step 5: Cell Output Structure
Each visible (non-space) cell stores:
```js
{
  x,       // Grid column index
  y,       // Grid row index
  char,    // Selected glyph from ramp
  color,   // "rgb(r,g,b)"
  opacity, // alpha / 9 (0..1)
  seed     // Deterministic pseudo-random value ((x * 17 + y * 31) % 97) / 97
}
```
Alongside `cells`, `rowText` stores full-width strings (including spaces) for `.txt` export.

---

## 5. Live Preview, Compare Split & Animation (`Art.render` & `studio.js`)

### 5.1 Preview Optimization & Views
- The preview canvases (`preview`, `previewArt`, `original`) are capped at `1080 px` width while preserving aspect ratio, keeping interactive slider updates fast even when export size is `1920 px`.
- When `effect === "still"`, `studio.js` renders once into the offscreen `previewArt` buffer and blits it via `ctx.drawImage(previewArt, 0, 0)` on repaints.
- **View modes**:
  - `ASCII`: Shows `#preview` only.
  - `Original`: Overlays `#original` canvas.
  - `Compare`: Clips `#original` via CSS `clip-path: inset(0 <100 - split>% 0 0)` and positions `#divider` at `split%`.
- `ResizeObserver` continuously invokes `fit()` to scale `#stage-art` cleanly inside `#stage` (including in fullscreen mode).

### 5.2 Animation Loop & Effects
- Loop duration is `duration = 3 / settings.speed` seconds (`1.5 s` at `2.0×`, `3.0 s` at `1.0×`, `6.0 s` at `0.5×`).
- `tick()` runs via `requestAnimationFrame`, clamping frame delta to `100 ms` and throttling canvas repaints to `>= 31 ms` (~30 fps) for smooth UI responsiveness.
- Normalized `phase` (`0..1`) drives `angle = phase * 2π`, `force = intensity / 100`, `emergence = (1 - cos(angle)) / 2`, and `block = Math.floor(phase * 24)`:

| Effect | Visual Behavior | Mechanism in `Art.render` |
| :--- | :--- | :--- |
| `still` | Static artwork | No displacement or opacity modulation |
| `wave` | Flowing horizontal/vertical ripple | Sinusoidal offset on `x` (`sin(angle + y * 0.18) * force * 3.5`) and `y` (`cos(angle + x * 0.08) * force * 0.4`) |
| `scan` | Moving CRT scanline band | Attenuates `opacity` within a wrapping vertical window `(y / rows - phase + 1) % 1` |
| `glitch` | Periodic horizontal slice tearing & glyph corruption | Slices rows by `(floor(y / 3) * 13 + block * 7) % 19 < 4`, shifts `x`, and swaps characters based on `cell.seed` |
| `pulse` | Concentric radial opacity wave | Modulates `opacity` with `sin(angle - distanceFromCenter * 10)` |
| `scatter` | Particles drift outward and reassemble seamlessly | Displaces `x` and `y` along per-cell `seed` directions scaled by cosine `emergence` (returns cleanly to `0` at `phase = 0` and `1`) |
| `decode` | Sweeping matrix-style character decryption | Scrambles glyphs inside a downward-sweeping band `(y / rows - phase + 1) % 1 < force * 0.27` |

---

## 6. Client-Side Export Workflows (`dist/export.js`)

When clicking **Download**, `studio.js` snapshots `grid`, `settings`, and `stillPhase`, creates an `AbortController`, and routes to the matching pipeline:

```mermaid
flowchart LR
    Export["Snapshot grid, settings, phase"] --> Check{Format}
    Check -->|TXT| T["Join rowText -> text/plain Blob"]
    Check -->|HTML| H["Build SVG <text> nodes -> text/html Blob"]
    Check -->|PNG / JPG / WebP| I["Render full-res canvas -> canvas.toBlob(0.94)"]
    Check -->|GIF| G["Render N frames -> Median-Cut 256 palette -> LZW -> GIF89a Blob"]
    Check -->|Video| V["captureStream(24) + MediaRecorder(8 Mbps) -> WebM/MP4 Blob"]
    T & H & I & G & V --> DL["Export.save(): ObjectURL + hidden <a download>"]
```

### 6.1 Static Raster (`PNG`, `JPG`, `WebP`)
- Creates an offscreen canvas at exact export resolution (`grid.width × grid.height`).
- Forces opaque background (`#090a0f`) for `JPG`, renders at `stillPhase`, and encodes via `canvas.toBlob(..., 0.94)`.

### 6.2 Custom Pure-JS GIF89a Encoder (`Export.gif`)
ASCII MOG implements a zero-dependency GIF encoder directly in [`dist/export.js`](../dist/export.js):
1. **Frame Count**: `1` frame if `effect === "still"`, or `Math.min(48, Math.max(12, Math.round(duration * 15)))` frames (~15 fps) for animated loops.
2. **Median-Cut Palette Quantization (`colorPalette`)**:
   - Samples pixels (every 4th pixel, `i += 16`) from frame `0` into 15-bit RGB555 buckets.
   - Iteratively splits the color box with the highest `range * Math.sqrt(count)` along its widest RGB channel until reaching `256` colors (or `255` colors + index `0` reserved for binary transparency when `settings.transparent` is enabled).
3. **Fast Palette Lookup**: Caches nearest-color matches in an `Int16Array(32768)` RGB555 lookup table across all frames.
4. **LZW Compression (`lzw`)**: Variable-width (`9` to `12` bits, max `4096` dictionary entries) LZW compressor emitting `Clear (256)` and `EOI (257)` codes, chunked into 255-byte GIF sub-blocks.
5. **Looping & Cancellation**: Writes the `NETSCAPE2.0` application extension for infinite looping, yields via `setTimeout(resolve, 0)` between frames so the UI stays responsive, updates progress percentage, and checks `signal.throwIfAborted()` so users can cancel mid-export.

### 6.3 Real-Time Video Recorder (`Export.video`)
- `Export.videoMime()` probes `MediaRecorder.isTypeSupported` in order:
  1. `video/webm;codecs=vp9`
  2. `video/webm;codecs=vp8`
  3. `video/webm`
  4. `video/mp4`
- Forces an opaque background, captures `canvas.captureStream(24)` with `MediaRecorder` at `8_000_000` bps (`8 Mbps`), and steps `draw(phase)` on a `1000 / 24` ms interval until `phase >= 1`. Supports `AbortSignal` cleanup.

### 6.4 Plain Text (`.txt`) & Colored HTML/SVG (`.html`)
- **TXT**: Joins `grid.rowText` with `\n`.
- **HTML**: Escapes special XML characters (`& < > " '`) and emits a self-contained HTML5 page containing a responsive `<svg>` (`viewBox="0 0 <width> <height>"`) where each glyph in `grid.cells` is a `<text>` element with exact `(x, y)` coordinates, `fill`, and `opacity`.

---

## 7. Hosting & Deployment Workflow

Because all runtime assets live inside `dist/` with relative paths (`style.css`, `art.js`, `export.js`, `studio.js`) and require no bundler or server-side execution:
- **Vercel**: [`vercel.json`](../vercel.json) sets `"framework": null`, `"buildCommand": null`, and `"outputDirectory": "dist"`, instructing Vercel to skip any build step and serve `dist/index.html` directly at the site root.
- **Static Hosts / Local Servers**: Serving the `dist/` directory on any static CDN (GitHub Pages, Netlify, Cloudflare Pages, or `python -m http.server --directory dist`) works identically.
