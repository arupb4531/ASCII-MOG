"use strict";

const $ = id => document.getElementById(id);
const defaults = {
  color: "rgb", ramp: "standard", custom: " .:-=+*#%@", density: 150, font: 12,
  brightness: 0, contrast: 0, effect: "still", speed: 1, intensity: 55, size: 960,
  transparent: false
};
const inputs = Object.fromEntries(Object.keys(defaults).map(key => [key, $(key)]));
const preview = $("preview"), original = $("original"), stage = $("stage");
const ctx = preview.getContext("2d");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const videoType = Export.videoMime();
const videoExt = videoType.startsWith("video/mp4") ? "mp4" : "webm";
const formatLabels = { png: "PNG", jpg: "JPG", webp: "WebP", gif: "GIF", video: videoExt.toUpperCase(), txt: "TXT", html: "HTML" };
$("format").querySelector('[value="video"]').textContent = videoType ? formatLabels.video + " video" : "Video unavailable";
$("format").querySelector('[value="video"]').disabled = !videoType;

let source, sourceName, sourceWidth, sourceHeight, grid, settings, previewArt;
let view = "ascii", phase = 0, playing = false, previousTime = 0, lastPaint = 0;
let refreshFrame = 0, playbackFrame = 0, loadSequence = 0, activeExport;

function readSettings() {
  return Object.fromEntries(Object.entries(inputs).map(([key, input]) => {
    const type = typeof defaults[key];
    return [key, type === "boolean" ? input.checked : type === "number" ? Number(input.value) : input.value];
  }));
}

function message(text, error = false) {
  const status = $("status");
  status.hidden = !text;
  status.textContent = text;
  status.dataset.error = error;
}

function sourceMessage(text, error = false) {
  const status = $("source-status");
  status.hidden = !text;
  status.textContent = text;
  status.dataset.error = error;
}

function duration(config = settings) { return 3 / config.speed; }

function fit() {
  if (!grid) return;
  const scale = Math.min(stage.clientWidth / grid.width, stage.clientHeight / grid.height);
  const surface = $("stage-art");
  surface.style.width = Math.max(1, Math.floor(grid.width * scale)) + "px";
  surface.style.height = Math.max(1, Math.floor(grid.height * scale)) + "px";
}

function applyView() {
  const split = Number($("compare").value);
  original.hidden = view === "ascii";
  original.style.clipPath = view === "split" ? "inset(0 " + (100 - split) + "% 0 0)" : "none";
  $("divider").style.left = split + "%";
  $("divider").hidden = view !== "split";
  $("compare-control").hidden = view !== "split";
  $("compare-v").textContent = split + "%";
  $("stage-tag").textContent = view === "original" ? "ORIGINAL" : view === "split" ? "ORIGINAL / ASCII" :
    settings.color === "rgb" ? "RGB / ASCII" : inputs.color.selectedOptions[0].textContent.toUpperCase() + " / ASCII";
  for (const button of document.querySelectorAll("[data-view]")) {
    button.setAttribute("aria-pressed", button.dataset.view === view);
  }
}

function updateTimeline() {
  $("timeline").value = Math.min(999, Math.round(phase * 1000));
  $("timeline-v").textContent = (phase * duration()).toFixed(2) + " s";
}

function paint() {
  if (!grid || view === "original") return;
  if (settings.effect === "still") {
    ctx.clearRect(0, 0, preview.width, preview.height);
    ctx.drawImage(previewArt, 0, 0);
  } else Art.render(ctx, grid, settings, phase);
}

function refresh(rebuild = true) {
  settings = readSettings();
  if (rebuild || !grid) {
    grid = Art.convert(source, settings);
    const width = Math.min(grid.width, 1080);
    const height = Math.min(grid.height, Math.max(1, Math.round(grid.height * width / grid.width)));
    preview.width = previewArt.width = original.width = width;
    preview.height = previewArt.height = original.height = height;
    original.getContext("2d").drawImage(source, 0, 0, width, height);
  }
  if (settings.effect === "still") {
    Art.render(previewArt.getContext("2d"), grid, settings);
  }
  $("stage-art").classList.toggle("checker", settings.transparent || view !== "ascii");
  $("density-v").textContent = settings.density + " cols";
  $("font-v").textContent = settings.font + " px";
  $("brightness-v").textContent = (settings.brightness > 0 ? "+" : "") + settings.brightness;
  $("contrast-v").textContent = (settings.contrast > 0 ? "+" : "") + settings.contrast;
  $("speed-v").textContent = settings.speed.toFixed(1) + "×";
  $("intensity-v").textContent = settings.intensity + "%";
  $("custom-field").hidden = settings.ramp !== "custom";
  const animated = settings.effect !== "still";
  for (const id of ["play", "speed", "intensity", "timeline"]) $(id).disabled = !animated;
  $("play").textContent = playing ? "Pause" : "Play";
  $("source-info").textContent = sourceWidth + " × " + sourceHeight + " source";
  $("grid-info").textContent = grid.columns + " × " + grid.rows + " glyph grid";
  $("export-dims").textContent = grid.width + " × " + grid.height + " px";
  fit();
  applyView();
  paint();
  updateTimeline();
}

function tick(time) {
  if (!playing) return;
  const elapsed = previousTime ? Math.min(100, time - previousTime) : 0;
  previousTime = time;
  phase = (phase + elapsed / (duration() * 1000)) % 1;
  if (time - lastPaint >= 31) {
    paint();
    updateTimeline();
    lastPaint = time;
  }
  playbackFrame = requestAnimationFrame(tick);
}

function setPlaying(next) {
  playing = next;
  cancelAnimationFrame(playbackFrame);
  previousTime = 0;
  lastPaint = 0;
  if (next) playbackFrame = requestAnimationFrame(tick);
  $("play").textContent = next ? "Pause" : "Play";
}

function useSource(canvas, name, width, height) {
  source = canvas;
  sourceName = name;
  sourceWidth = width;
  sourceHeight = height;
  phase = 0;
  $("source-name").textContent = name;
  $("source-name").title = name;
  view = "ascii";
  refresh();
}

let demo;
function showDemo() {
  loadSequence++;
  sourceMessage("");
  if (!demo) demo = Art.demo();
  useSource(demo, "saturn.png", demo.width, demo.height);
}

async function upload(file) {
  if (!file) return;
  const sequence = ++loadSequence;
  if (file.size > 25 * 1024 * 1024) { sourceMessage("Choose an image smaller than 25 MB.", true); return; }
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|bmp|gif|svg)$/i.test(file.name)) {
    sourceMessage("Choose a PNG, JPG, WebP, GIF, BMP, or SVG image.", true);
    return;
  }
  sourceMessage("Reading image…");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (sequence !== loadSequence) return;
    const rawWidth = image.naturalWidth, rawHeight = image.naturalHeight;
    if (!rawWidth || !rawHeight) throw new Error("Image dimensions are missing.");
    const scale = Math.min(1, 3200 / Math.max(rawWidth, rawHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(rawWidth * scale));
    canvas.height = Math.max(1, Math.round(rawHeight * scale));
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    useSource(canvas, file.name || "clipboard.png", rawWidth, rawHeight);
    sourceMessage(/gif$/i.test(file.type || file.name) ? "GIF loaded as a still. Add motion in Animation." : "");
  } catch {
    if (sequence === loadSequence) sourceMessage("This image could not be opened. Try saving it as PNG or JPG.", true);
  } finally { URL.revokeObjectURL(url); }
}

for (const [key, input] of Object.entries(inputs)) {
  input.addEventListener("input", () => {
    if (key === "effect") {
      phase = 0;
      setPlaying(input.value !== "still" && !reducedMotion.matches);
    }
    cancelAnimationFrame(refreshFrame);
    refreshFrame = requestAnimationFrame(() => refresh());
  });
}
$("reset").addEventListener("click", () => {
  for (const [key, value] of Object.entries(defaults)) {
    if (typeof value === "boolean") inputs[key].checked = value;
    else inputs[key].value = value;
  }
  setPlaying(false);
  phase = 0;
  refresh();
});
$("file").addEventListener("change", event => {
  upload(event.target.files[0]);
  event.target.value = "";
});
$("drop").addEventListener("click", () => $("file").click());
$("drop").addEventListener("dragover", event => {
  event.preventDefault();
  $("drop").classList.add("dragging");
});
$("drop").addEventListener("dragleave", () => $("drop").classList.remove("dragging"));
$("drop").addEventListener("drop", event => {
  event.preventDefault();
  $("drop").classList.remove("dragging");
  upload(event.dataTransfer.files[0]);
});
document.addEventListener("paste", event => {
  const file = Array.from(event.clipboardData?.items || []).find(item => item.type.startsWith("image/"))?.getAsFile();
  if (file) { event.preventDefault(); upload(file); }
});
$("sample").addEventListener("click", showDemo);
for (const button of document.querySelectorAll("[data-view]")) {
  button.addEventListener("click", () => {
    view = button.dataset.view;
    $("stage-art").classList.toggle("checker", settings.transparent || view !== "ascii");
    applyView();
    paint();
  });
}
$("compare").addEventListener("input", applyView);
$("play").addEventListener("click", () => setPlaying(!playing));
$("timeline").addEventListener("input", () => {
  setPlaying(false);
  phase = Number($("timeline").value) / 1000;
  updateTimeline();
  paint();
});
$("fullscreen").hidden = !document.fullscreenEnabled;
$("fullscreen").addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await stage.requestFullscreen();
  } catch {
    message("Full-screen preview is unavailable here.", true);
  }
});
new ResizeObserver(fit).observe(stage);

function updateDownloadLabel() {
  $("download").textContent = "↓ Download " + formatLabels[$("format").value];
}
$("format").addEventListener("change", updateDownloadLabel);
$("cancel").addEventListener("click", () => activeExport?.abort());
$("download").addEventListener("click", async () => {
  if (activeExport) return;
  cancelAnimationFrame(refreshFrame);
  refresh();
  const controller = activeExport = new AbortController();
  const { signal } = controller;
  const currentGrid = grid, config = { ...settings }, stillPhase = phase;
  const format = $("format").value;
  const stem = sourceName.replace(/\.[^.]+$/, "").replace(/[^a-z\d_-]+/gi, "-").replace(/^-+|-+$/g, "") || "art";
  const animated = config.effect !== "still";
  const isMotionFormat = format === "video" || format === "gif";
  const progress = value => message("Encoding " + formatLabels[format] + " · " + Math.floor(value * 100) + "%");
  $("download").disabled = true;
  $("cancel").hidden = !isMotionFormat;
  message("Preparing " + formatLabels[format] + "…");
  try {
    let blob, ext = format;
    if (format === "txt") blob = new Blob([currentGrid.rowText.join("\n")], { type: "text/plain" });
    else if (format === "html") blob = Export.html(currentGrid, config);
    else {
      const canvas = document.createElement("canvas");
      canvas.width = currentGrid.width;
      canvas.height = currentGrid.height;
      const target = canvas.getContext("2d", { willReadFrequently: format === "gif" });
      if (format === "jpg" || format === "video") config.transparent = false;
      const draw = time => Art.render(target, currentGrid, config, time);
      if (format === "gif") blob = await Export.gif(target, draw, duration(config), animated, config.transparent, progress, signal);
      else if (format === "video") {
        blob = await Export.video(target, draw, duration(config), progress, signal);
        ext = videoExt;
      } else {
        draw(stillPhase);
        blob = await Export.canvasBlob(canvas, "image/" + (format === "jpg" ? "jpeg" : format));
      }
    }
    signal.throwIfAborted();
    Export.save(blob, stem + "-ascii." + ext);
    message(formatLabels[format] + " download started.");
  } catch (error) {
    message(signal.aborted ? "Export canceled." : error.message || "Export failed. Try a smaller output size.", !signal.aborted);
  } finally {
    activeExport = undefined;
    $("download").disabled = false;
    $("cancel").hidden = true;
    updateDownloadLabel();
  }
});

previewArt = document.createElement("canvas");
showDemo();
updateDownloadLabel();

