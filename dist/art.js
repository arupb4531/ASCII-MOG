"use strict";

const Art = (() => {
  const background = "#090a0f";
  const ramps = { standard: " .:-=+*#%@", fine: " .'-,~:;=!*#$%@", blocks: " ░▒▓█", binary: " .01" };
  const font = size => '700 ' + size + 'px "Cascadia Mono", Consolas, monospace';
  const tau = 2 * Math.PI;
  const clamp = (x, min = 0, max = 255) => Math.max(min, Math.min(max, x));

  function demo() {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 520;
    const ctx = canvas.getContext("2d");
    const data = ctx.createImageData(canvas.width, canvas.height);
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const px = x - 477, py = y - 257;
        const rx = px * .906 - py * .423, ry = px * .423 + py * .906;
        const ring = Math.hypot(rx, ry * 3.55);
        const sphere = Math.hypot(px, py);
        const seed = ((x * 73856093) ^ (y * 19349663)) >>> 0;
        const grain = (seed % 101) / 101;
        const haze = Math.exp(-Math.hypot(px * .76, py) / 118);
        const star = seed % 2801 === 0 ? 165 + seed % 90 : 0;
        let r = 5 + 17 * haze + star, g = 7 + 11 * haze + star * .88, b = 15 + 50 * haze + star;

        function paintRing() {
          const texture = .55 + .28 * Math.sin(ring * .24) + .09 * Math.cos(ring * .58);
          const alpha = clamp(texture * Math.min(1, (ring - 167) / 14, (347 - ring) / 25), 0, 1);
          const warmth = Math.sin(ring * .042 + rx * .008) * .5 + .5;
          const light = .8 + .2 * Math.cos((rx + ry) * .012);
          r += (light * (120 + 135 * warmth) - r) * alpha;
          g += (light * (102 + 70 * warmth) - g) * alpha;
          b += (light * (255 - 23 * warmth) - b) * alpha;
        }

        const inRing = ring > 167 && ring < 347 && !(ring > 252 && ring < 263) && !(ring > 309 && ring < 315);
        if (inRing && ry < 0) paintRing();
        if (sphere < 151) {
          const z = Math.sqrt(1 - (sphere / 151) ** 2);
          const illumination = clamp((-px * .48 - py * .59) / 151 + z * .69, .03, 1);
          const latitude = ry * .84 + z * 25;
          const bands = .5 + .2 * Math.sin(latitude * .15) + .11 * Math.cos(latitude * .45 + px * .017) + grain * .1;
          const warm = clamp(.65 - ry / 190, .05, 1);
          r = (87 + warm * 145) * ((.65 + bands * .55) * illumination) + 18;
          g = (63 + warm * 88) * ((.65 + bands * .55) * illumination) + 16;
          b = 125 + 88 * illumination - 45 * warm;
        }
        if (inRing && ry >= 0) paintRing();
        const i = (y * canvas.width + x) * 4;
        data.data[i] = r;
        data.data[i + 1] = g;
        data.data[i + 2] = b;
        data.data[i + 3] = 255;
      }
    }
    ctx.putImageData(data, 0, 0);
    return canvas;
  }

  function dimensions(width, ratio) {
    const height = Math.max(1, Math.round(width / ratio));
    const scale = Math.min(1, 2160 / height);
    return { width: Math.max(1, Math.round(width * scale)), height: Math.round(height * scale) };
  }

  function convert(source, settings) {
    const { width, height } = dimensions(settings.size, source.width / source.height);
    const sample = document.createElement("canvas");
    const ctx = sample.getContext("2d", { willReadFrequently: true });
    ctx.font = font(settings.font);
    const advance = ctx.measureText("M").width;
    const columns = Math.max(1, Math.min(settings.density, Math.floor(width / advance)));
    const rows = clamp(Math.round(columns * height / width * .57), 1, 300);
    const ramp = Array.from(settings.ramp === "custom" ? settings.custom || ramps.standard : ramps[settings.ramp]);
    // Supersample each cell, then average RGB weighted by source opacity.
    sample.width = columns * 3;
    sample.height = rows * 3;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, sample.width, sample.height);
    const { data } = ctx.getImageData(0, 0, sample.width, sample.height);
    const cells = [];
    const rowText = [];
    const contrast = (100 + settings.contrast) / (100 - settings.contrast);
    const adjust = value => clamp((value - 127.5) * contrast + 127.5 + settings.brightness * 2.55) | 0;
    for (let y = 0; y < rows; y++) {
      let line = "";
      for (let x = 0; x < columns; x++) {
        let r = 0, g = 0, b = 0, alpha = 0;
        for (let dy = 0; dy < 3; dy++) {
          for (let dx = 0; dx < 3; dx++) {
            const i = ((y * 3 + dy) * sample.width + x * 3 + dx) * 4;
            const a = data[i + 3] / 255;
            r += data[i] * a;
            g += data[i + 1] * a;
            b += data[i + 2] * a;
            alpha += a;
          }
        }
        if (alpha < .10) {
          line += " ";
          continue;
        }
        r = adjust(r / alpha);
        g = adjust(g / alpha);
        b = adjust(b / alpha);
        const luma = .2126 * r + .7152 * g + .0722 * b;
        const shade = Math.floor(luma / 256 * ramp.length);
        const char = ramp[shade];
        line += char;
        if (char === " ") continue;
        switch (settings.color) {
          case "gray": r = g = b = Math.round(luma); break;
          case "green": [r, g, b] = [luma * .33, luma, luma * .52]; break;
          case "amber": [r, g, b] = [luma, luma * .67, luma * .28]; break;
          case "neon": [r, g, b] = [luma * .84 + r * .16, luma * .31 + g * .30, luma * .86 + b * .14]; break;
          case "invert": [r, g, b] = [255 - r, 255 - g, 255 - b]; break;
        }
        cells.push({ x, y, char, color: "rgb(" + Math.round(r) + "," + Math.round(g) + "," + Math.round(b) + ")",
          opacity: alpha / 9, seed: ((x * 17 + y * 31) % 97) / 97 });
      }
      rowText.push(line);
    }
    return { width, height, columns, rows, cells, rowText, ramp };
  }

  function render(ctx, grid, settings, phase = 0) {
    const { width, height } = ctx.canvas;
    if (settings.transparent) ctx.clearRect(0, 0, width, height);
    else {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
    }
    const stepX = width / grid.columns;
    const stepY = height / grid.rows;
    ctx.font = font(settings.font * width / grid.width);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const angle = phase * tau;
    const force = settings.intensity / 100;
    const emergence = (1 - Math.cos(angle)) / 2;
    const block = Math.floor(phase * 24);
    for (const cell of grid.cells) {
      let x = cell.x + .5, y = cell.y + .5;
      let char = cell.char, opacity = cell.opacity;
      switch (settings.effect) {
        case "wave":
          x += Math.sin(angle + y * .18) * force * 3.5;
          y += Math.cos(angle + x * .08) * force * .4;
          break;
        case "scan": {
          const band = (y / grid.rows - phase + 1) % 1;
          opacity *= 1 - force * .42 * Math.min(1, band * 9, (1 - band) * 9);
          break;
        }
        case "glitch":
          if ((Math.floor(y / 3) * 13 + block * 7) % 19 < 4) {
            x += Math.sin(y + block) * force * 8;
            if (cell.seed < force * .42) char = grid.ramp[(Math.floor(cell.seed * 113) + block) % grid.ramp.length];
          }
          break;
        case "pulse":
          opacity *= 1 - force * .48 * (1 + Math.sin(angle - Math.hypot(x / grid.columns - .5, y / grid.rows - .5) * 10)) / 2;
          break;
        case "scatter":
          x += Math.sin(cell.seed * 19) * emergence * force * 24;
          y += Math.cos(cell.seed * 23) * emergence * force * 15;
          opacity *= 1 - emergence * force * .5;
          break;
        case "decode": {
          const dist = (y / grid.rows - phase + 1) % 1;
          if (dist < force * .27) char = grid.ramp[(Math.floor(cell.seed * 91) + block) % grid.ramp.length];
          break;
        }
      }
      ctx.fillStyle = cell.color;
      ctx.globalAlpha = opacity;
      ctx.fillText(char, x * stepX, y * stepY);
    }
    ctx.globalAlpha = 1;
  }

  return { background, font, demo, convert, render };
})();

