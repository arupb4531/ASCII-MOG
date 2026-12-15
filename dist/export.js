"use strict";

const Export = (() => {
  const yieldFrame = () => new Promise(resolve => setTimeout(resolve, 0));
  const canvasBlob = (canvas, type) => new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob && blob.type === type ? resolve(blob) :
      reject(new Error("This browser could not encode the selected image format.")), type, .94);
  });

  function colorPalette(pixels, transparent) {
    const counts = new Map();
    for (let i = 0; i < pixels.length; i += 16) {
      if (transparent && pixels[i + 3] < 128) continue;
      const key = (pixels[i] >> 3) << 10 | (pixels[i + 1] >> 3) << 5 | (pixels[i + 2] >> 3);
      const bucket = counts.get(key);
      if (bucket) {
        bucket.r += pixels[i];
        bucket.g += pixels[i + 1];
        bucket.b += pixels[i + 2];
        bucket.n++;
      } else counts.set(key, { r: pixels[i], g: pixels[i + 1], b: pixels[i + 2], n: 1 });
    }
    const bins = Array.from(counts.values(), ({r,g,b,n}) => ({r:r/n,g:g/n,b:b/n,n}));
    const channels = ["r", "g", "b"];
    function box(colors) {
      const min = [255, 255, 255], max = [0, 0, 0];
      let count = 0;
      for (const color of colors) {
        count += color.n;
        channels.forEach((channel, i) => {
          min[i] = Math.min(min[i], color[channel]);
          max[i] = Math.max(max[i], color[channel]);
        });
      }
      const ranges = max.map((value, i) => value - min[i]);
      const range = Math.max(...ranges);
      return { colors, count, channel: channels[ranges.indexOf(range)], score: colors.length > 1 ? range * Math.sqrt(count) : 0 };
    }
    const boxes = bins.length ? [box(bins)] : [];
    while (boxes.length && boxes.length < (transparent ? 255 : 256)) {
      boxes.sort((a, b) => b.score - a.score);
      const largest = boxes[0];
      if (!largest.score) break;
      const { colors, channel, count } = largest;
      colors.sort((a, b) => a[channel] - b[channel]);
      let cut = 0, total = 0;
      while (cut < colors.length - 1 && total < count / 2) total += colors[cut++].n;
      boxes.splice(0, 1, box(colors.slice(0, cut)), box(colors.slice(cut)));
    }
    const palette = transparent ? [[0, 0, 0]] : [];
    for (const { colors, count } of boxes) {
      palette.push(channels.map(channel => Math.round(colors.reduce((sum, item) => sum + item[channel] * item.n, 0) / count)));
    }
    if (palette.length < 2) palette.push([0, 0, 0]);
    return palette;
  }

  function lzw(indices) {
    const bytes = [];
    let bits = 0, packed = 0, width = 9, next = 258, decoderNext = 258, previous = false;
    const dict = new Map();
    function emit(code) {
      packed |= code << bits;
      bits += width;
      while (bits >= 8) {
        bytes.push(packed & 255);
        packed >>>= 8;
        bits -= 8;
      }
      if (code === 256) {
        width = 9;
        next = decoderNext = 258;
        previous = false;
        dict.clear();
      } else if (code !== 257) {
        if (previous && decoderNext < 4096 && ++decoderNext === (1 << width) && width < 12) width++;
        previous = true;
      }
    }
    emit(256);
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const suffix = indices[i];
      const key = (prefix << 8) | suffix;
      const match = dict.get(key);
      if (match !== undefined) {
        prefix = match;
      } else {
        emit(prefix);
        if (next < 4096) dict.set(key, next++);
        else emit(256);
        prefix = suffix;
      }
    }
    emit(prefix);
    emit(257);
    if (bits) bytes.push(packed & 255);
    return Uint8Array.from(bytes);
  }

  async function gif(ctx, draw, duration, animated, transparent, progress, signal) {
    const { width, height } = ctx.canvas;
    const frames = animated ? Math.min(48, Math.max(12, Math.round(duration * 15))) : 1;
    const chunks = [];
    const append = values => chunks.push(Uint8Array.from(values));
    const word = n => [n & 255, (n >> 8) & 255];
    const ascii = s => Array.from(s, char => char.charCodeAt(0));
    draw(0);
    const palette = colorPalette(ctx.getImageData(0, 0, width, height).data, transparent);
    const lookup = new Int16Array(32768).fill(-1);
    const table = new Uint8Array(768);
    palette.forEach((rgb, i) => table.set(rgb, i * 3));
    append([...ascii("GIF89a"), ...word(width), ...word(height), 247, 0, 0]);
    chunks.push(table);
    if (animated) append([33, 255, 11, ...ascii("NETSCAPE2.0"), 3, 1, 0, 0, 0]);

    for (let frame = 0; frame < frames; frame++) {
      signal.throwIfAborted();
      if (frame) draw(frame / frames);
      const pixels = ctx.getImageData(0, 0, width, height).data;
      const indices = new Uint8Array(width * height);
      for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
        if (transparent && pixels[i + 3] < 128) continue;
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
        const key = (r >> 3) << 10 | (g >> 3) << 5 | (b >> 3);
        if (lookup[key] < 0) {
          let best = transparent ? 1 : 0, distance = Infinity;
          for (let j = best; j < palette.length; j++) {
            const color = palette[j];
            const d = (r - color[0]) ** 2 + (g - color[1]) ** 2 + (b - color[2]) ** 2;
            if (d < distance) { best = j; distance = d; }
          }
          lookup[key] = best;
        }
        indices[p] = lookup[key];
      }
      const delay = Math.round((frame + 1) * duration * 100 / frames) - Math.round(frame * duration * 100 / frames);
      append([33, 249, 4, transparent ? 9 : 4, ...word(delay), 0, 0,
        44, 0, 0, 0, 0, ...word(width), ...word(height), 0, 8]);
      const compressed = lzw(indices);
      for (let i = 0; i < compressed.length; i += 255) {
        const data = compressed.subarray(i, i + 255);
        append([data.length]);
        chunks.push(data);
      }
      append([0]);
      progress((frame + 1) / frames);
      await yieldFrame();
    }
    signal.throwIfAborted();
    append([59]);
    return new Blob(chunks, { type: "image/gif" });
  }

  function videoMime() {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return "";
    return ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"]
      .find(type => MediaRecorder.isTypeSupported(type)) || "";
  }

  function video(ctx, draw, duration, progress, signal) {
    const mimeType = videoMime();
    if (!mimeType) return Promise.reject(new Error("Video export is unavailable in this browser. GIF is available."));
    draw(0);
    const stream = ctx.canvas.captureStream(24);
    return new Promise((resolve, reject) => {
      let recorder, timer;
      const chunks = [];
      const cleanup = () => {
        clearInterval(timer);
        signal.removeEventListener("abort", abort);
        stream.getTracks().forEach(track => track.stop());
      };
      function abort() {
        reject(signal.reason);
        if (recorder?.state === "recording") recorder.stop();
        cleanup();
      }
      try {
        signal.throwIfAborted();
        recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
        recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
        recorder.onerror = () => { cleanup(); reject(new Error("Video encoding failed. Try a smaller output size.")); };
        recorder.onstop = () => {
          cleanup();
          if (!chunks.length) reject(new Error("The browser produced an empty video. Try a smaller output size."));
          else resolve(new Blob(chunks, { type: mimeType.split(";")[0] }));
        };
        signal.addEventListener("abort", abort, { once: true });
        recorder.start();
        const started = performance.now();
        timer = setInterval(() => {
          const phase = (performance.now() - started) / (duration * 1000);
          if (phase >= 1) { clearInterval(timer); recorder.stop(); return; }
          draw(phase);
          progress(phase);
        }, 1000 / 24);
      } catch (error) { cleanup(); reject(error); }
    });
  }

  function html(grid, settings) {
    const escape = char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char;
    const svg = ['<!doctype html><html lang="en"><meta charset="utf-8"><title>ASCII MOG artwork</title>',
      '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:' +
      (settings.transparent ? "transparent" : Art.background) + '}svg{max-width:100%;height:auto}</style>',
      '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Colored ASCII artwork" width="' + grid.width +
      '" height="' + grid.height + '" viewBox="0 0 ' + grid.width + ' ' + grid.height + '" font-family="Cascadia Mono, Consolas, monospace" font-weight="700" font-size="' +
      settings.font + '" text-anchor="middle" dominant-baseline="central">'];
    for (const {x, y, char, color, opacity} of grid.cells) {
      svg.push('<text x="' + ((x + .5) * grid.width / grid.columns).toFixed(2) + '" y="' +
        ((y + .5) * grid.height / grid.rows).toFixed(2) + '" fill="' + color + '" opacity="' +
        opacity.toFixed(3) + '">' + escape(char) + '</text>');
    }
    return new Blob([...svg, '</svg></html>'], { type: "text/html" });
  }

  function save(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  return { canvasBlob, gif, video, videoMime, html, save };
})();

