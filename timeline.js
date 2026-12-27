"use strict";
let showCaptions = true,
  snapping = true;
const sectionName = (text) => {
  const h = document.createElement("h4");
  h.textContent = text;
  return h;
};
const audioEnd = () =>
  Math.max(
    0,
    ...layers
      .filter((l) => l.kind === "audio")
      .map((l) => l.start + duration(l)),
  );
$("cc").onclick = () => {
  showCaptions = !showCaptions;
  $("cc").textContent = showCaptions ? "CC · On" : "CC · Off";
  $("cc").classList.toggle("active", showCaptions);
  draw();
  say("Preview only · Captions stay in the export");
};
$("snap").onclick = () => {
  $("snap").classList.toggle("active", (snapping = !snapping));
};
function reveal(t) {
  const sc = $("scroll"),
    pos = t * +$("zoom").value;
  if (pos < sc.scrollLeft || pos > sc.scrollLeft + sc.clientWidth - 42)
    sc.scrollLeft = Math.max(0, pos - 55);
}
function fitSequence() {
  const span = Math.max(
    total(),
    ...layers.map((c) => c.start + duration(c)),
    1,
  );
  $("zoom").value = Math.min(160, (($("scroll").clientWidth || window.innerWidth-80) - 108) / span);
  $("scroll").scrollLeft = 0;
  timeline();
  draw();
}
$("fitAll").onclick = fitSequence;
function matchAudio() {
  const c = clips.at(-1),
    end = audioEnd();
  if (!end || c?.kind !== "image" || end <= start(c))
    return say("The audio must end within or after the final photo");
  checkpoint();
  c.out = end - start(c);
  c.sized = true;
  selected = c;
  refresh();
  fitSequence();
  say("Final photo ends at " + stamp(end));
}
function shiftFollowing(c, delta) {
  if (!clips.includes(c)) return;
  const following = new Set(clips.slice(clips.indexOf(c) + 1).map((k) => k.id));
  for (const l of layers)
    if (following.has(l.sourceClip)) l.start = Math.max(0, l.start + delta);
}
$("match").onclick = matchAudio;
function snapTime(value, px, except, playhead = time) {
  if (!snapping) return value;
  let best = value,
    distance = Math.min(7 / px, 0.4);
  function tryPoint(t) {
    if (Math.abs(t - value) < distance) {
      distance = Math.abs(t - value);
      best = t;
    }
  }
  tryPoint(playhead);
  for (const mark of markers) tryPoint(mark.t);
  tryPoint(0);
  let pos = 0;
  for (const c of clips) {
    pos += duration(c);
    if (c !== except) tryPoint(pos);
  }
  for (const c of layers)
    if (c !== except && !c.caption) {
      tryPoint(c.start);
      tryPoint(c.start + duration(c));
    }
  return best;
}
function addHandles(b, c, px) {
  if (duration(c) * px < 20) return;
  for (const side of ["left", "right"]) {
    const handle = document.createElement("span");
    handle.className = "grip " + side;
    handle.title =
      c.kind === "image"
        ? "Drag outward to extend the photo"
        : "Trim source " + (side === "left" ? "start" : "end");
    b.append(handle);
    handle.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      pause();
      const original = { ...c },
        at = c.start ?? start(c),
        old = duration(c),
        cursor = time,
        sc = $("scroll"),
        origin = sc.scrollLeft;
      const min = 0.1,
        isLeft = side === "left";
      let moved = false;
      const move = (ev) => {
        const diff = ev.clientX - e.clientX;
        if (!moved && Math.abs(diff) < 2) return;
        if (!moved) {
          checkpoint();
          moved = true;
          selected = c;
        }
        const rect = sc.getBoundingClientRect();
        if (ev.clientX > rect.right - 12) sc.scrollLeft += 14;
        if (ev.clientX < rect.left + 12) sc.scrollLeft -= 14;
        const dx = (diff + sc.scrollLeft - origin) / px;
        let next = old + (isLeft ? -dx : dx);
        if (!ev.altKey) next = snapTime(at + next, px, c, cursor) - at;
        const max =
          c.kind === "video" || c.kind === "audio"
            ? (isLeft
                ? original.out
                : assets.get(c.asset).el.duration - original.in) / c.speed
            : 86400;
        next = clamp(next, Math.min(max, min), max);
        if (c.start !== undefined && isLeft) {
          next = Math.min(next, at + old);
          c.start = at + old - next;
        }
        const before = duration(c);
        if ((c.kind === "video" || c.kind === "audio") && isLeft)
          c.in = original.out - next * c.speed;
        else c.out = original.in + next * c.speed;
        c.sized = true;
        shiftFollowing(c, duration(c) - before);
        time = clamp(
          c.start !== undefined && isLeft ? c.start : at + next - 0.001,
          0,
          total(),
        );
        timeline();
        draw();
        $("trimInfo").hidden = false;
        $("trimInfo").textContent = next.toFixed(2) + " s";
        $("trimInfo").style.left =
          clamp(ev.clientX - 40, 5, innerWidth - 105) + "px";
        $("trimInfo").style.top = Math.max(4, ev.clientY - 55) + "px";
      };
      const finish = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
        $("trimInfo").hidden = true;
        if (moved) {
          time = Math.min(cursor, total());
          refresh();
        }
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
    };
  }
}
const hint = document.createElement("output");
hint.id = "trimInfo";
hint.hidden = true;
document.body.append(hint);
const videoEffects = [
  "None",
  "VHS",
  "Old film",
  "Vignette",
  "Light leak",
  "Camera shake",
  "Dream glow",
  "Pixel mosaic",
  "Snow",
  "Letterbox",
  "Split screen",
  "Prism",
  "Scan lines",
  "Mirror",
  "Rain",
  "Bokeh",
  "Fireflies",
  "Zoom trail",
  "Ripple",
  "Film gate",
  "Duotone",
  "Lens flare",
  "Halftone",
];
const scratch = document.createElement("canvas");
function applyFX(g, fx, t, power) {
  const src = g.canvas,
    w = src.width,
    h = src.height,
    k = power / 100;
  if (!k || fx === "None") return;
  g.save();
  g.globalAlpha = k;
  function copy(scale = 1) {
    scratch.width = Math.max(1, Math.round(w * scale));
    scratch.height = Math.max(1, Math.round(h * scale));
    scratch
      .getContext("2d")
      .drawImage(src, 0, 0, scratch.width, scratch.height);
  }
  function rand(i) {
    let x = Math.sin(i * 78.233 + 4) * 43758.5453;
    return x - Math.floor(x);
  }
  function shade() {
    const grad = g.createRadialGradient(
      w * 0.5,
      h * 0.5,
      0,
      w * 0.5,
      h * 0.5,
      Math.hypot(w, h) * 0.51,
    );
    grad.addColorStop(0, "transparent");
    grad.addColorStop(0.5, "#0001");
    grad.addColorStop(1, "#000");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }
  switch (fx) {
    case "Mirror":
      copy();
      g.translate(w, 0);
      g.scale(-1, 1);
      g.drawImage(scratch, 0, 0, w / 2, h, 0, 0, w / 2, h);
      break;
    case "Rain":
      g.strokeStyle = "#d8edff99";
      g.lineWidth = Math.max(0.6, h / 820);
      g.beginPath();
      for (let i = 0; i < 190; i++) {
        const y = (rand(i + 23) + t * (0.75 + rand(i))) % 1,
          x = (rand(i) + 1 - y * 0.11) % 1;
        g.moveTo(x * w, y * h);
        g.lineTo(x * w - 0.006 * w, (y + 0.05) * h);
      }
      g.stroke();
      break;
    case "Bokeh":
    case "Fireflies":
      g.globalCompositeOperation = "screen";
      for (let i = 0; i < 28; i++) {
        const x = (rand(i) + 0.04 * Math.cos(t + i)) * w,
          y = ((((rand(i + 300) + 10 - t * 0.04) % 1) + 1) % 1) * h;
        const r = h * (fx === "Bokeh" ? 0.08 + 0.12 * rand(i + 44) : 0.03);
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(
          0,
          fx === "Fireflies" ? "#fffcb4" : i % 2 ? "#ff8ba455" : "#83dfff55",
        );
        grad.addColorStop(1, "transparent");
        g.fillStyle = grad;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      break;
    case "Zoom trail":
      copy();
      g.globalAlpha = k * 0.2;
      for (let i = 1; i <= 6; i++) {
        const v = i * (0.018 + 0.012 * Math.cos(t * 4));
        g.drawImage(scratch, -w * v, -h * v, w * (1 + 2 * v), h * (1 + 2 * v));
      }
      break;
    case "Ripple":
      copy();
      for (let i = 0; i < 75; i++) {
        const y = (i * h) / 75;
        g.drawImage(
          scratch,
          0,
          y,
          w,
          h / 75,
          (Math.sin(i * 0.26 + t * 5) * 0.024 - 0.03) * w,
          y,
          w * 1.06,
          h / 75 + 0.5,
        );
      }
      break;
    case "Film gate":
      g.fillStyle = "#101015";
      for (const x of [0, w * 0.93]) {
        g.fillRect(x, 0, w * 0.07, h);
        g.fillStyle = "#fff1c9";
        for (let i = -1; i < 12; i++)
          g.fillRect(
            x + w * 0.02,
            ((i + ((t * 5) % 1)) * h) / 12,
            w * 0.03,
            h * 0.048,
          );
        g.fillStyle = "#101015";
      }
      break;
    case "Duotone":
      copy();
      g.filter = "grayscale(1) contrast(1.45)";
      g.drawImage(scratch, 0, 0);
      g.filter = "none";
      g.globalCompositeOperation = "multiply";
      g.fillStyle = "#ff8abf";
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "screen";
      g.fillStyle = "#140562";
      g.fillRect(0, 0, w, h);
      break;
    case "Lens flare": {
      g.globalCompositeOperation = "screen";
      const x = w * (0.5 + 0.45 * Math.sin(t * 1.4));
      for (let i = 0; i < 7; i++) {
        g.fillStyle = i % 2 ? "#94d7ff66" : "#ffda9777";
        g.beginPath();
        g.arc(
          x + ((w - 2 * x) * i) / 6,
          h * (0.2 + 0.1 * i),
          h * (0.018 + 0.055 * rand(i + 1)),
          0,
          Math.PI * 2,
        );
        g.fill();
      }
      const light = g.createRadialGradient(x, h * 0.2, 0, x, h * 0.2, h * 0.3);
      light.addColorStop(0, "white");
      light.addColorStop(1, "transparent");
      g.fillStyle = light;
      g.fillRect(0, 0, w, h);
      break;
    }
    case "Halftone": {
      const step = Math.max(4, h / 65);
      g.fillStyle = "#110924bb";
      g.beginPath();
      for (let i = 0; i < w; i += step)
        for (let j = 0; j < h; j += step) {
          g.moveTo(i + step * 0.28, j);
          g.arc(i, j, step * 0.28, 0, Math.PI * 2);
        }
      g.fill();
      break;
    }
    case "Vignette":
      shade();
      break;
    case "Letterbox":
      g.globalAlpha = 1;
      g.fillStyle = "#000";
      g.fillRect(0, 0, w, h * 0.17 * k);
      g.fillRect(0, h * (1 - 0.17 * k), w, h * 0.17 * k);
      break;
    case "VHS":
    case "Scan lines":
      if (fx === "VHS") {
        copy();
        g.filter = "contrast(1.18) saturate(1.55) hue-rotate(12deg)";
        for (let i = 0; i < 35; i++) {
          const y = (i * h) / 35;
          g.drawImage(
            scratch,
            0,
            y,
            w,
            h / 35,
            w * k * 0.018 * Math.sin(30 * t + i * 0.8),
            y,
            w,
            h / 35 + 1,
          );
        }
        g.filter = "none";
        g.fillStyle = "#ffffff29";
        g.fillRect(0, ((t * 0.31) % 1) * h, w, h * 0.05);
      }
      g.fillStyle = "#0007";
      for (let y = 0; y < h; y += Math.max(3, h / 145))
        g.fillRect(0, y, w, Math.max(1, h / 480));
      break;
    case "Old film":
      copy();
      g.filter = "grayscale(.9) sepia(.62) contrast(1.28)";
      g.drawImage(scratch, 0, 0);
      g.filter = "none";
      shade();
      g.fillStyle = "#fff9";
      const tick = Math.floor(t * 16);
      for (let i = 0; i < 190; i++)
        g.fillRect(
          rand(i + tick) * w,
          rand(i * 3 + tick) * h,
          Math.max(1, h * 0.002),
          Math.max(1, h * 0.003),
        );
      g.fillStyle = "#fff5";
      g.fillRect(rand(Math.floor(t * 4)) * w, 0, Math.max(1, w * 0.001), h);
      break;
    case "Light leak": {
      const x = w * (0.5 + 0.62 * Math.cos(t * 1.9)),
        y = h * (0.5 + 0.33 * Math.sin(t * 3));
      const glow = g.createRadialGradient(x, y, 0, x, y, w * 0.8);
      glow.addColorStop(0, "#fff6b7");
      glow.addColorStop(0.36, "#ff6b2ea6");
      glow.addColorStop(1, "transparent");
      g.globalCompositeOperation = "screen";
      g.fillStyle = glow;
      g.fillRect(0, 0, w, h);
      break;
    }
    case "Camera shake":
      copy();
      g.globalAlpha = 1;
      g.drawImage(
        scratch,
        w * 0.045 * k * (Math.sin(t * 38) - 1),
        h * 0.045 * k * (Math.cos(t * 43) - 1),
        w * (1 + 0.09 * k),
        h * (1 + 0.09 * k),
      );
      break;
    case "Dream glow":
      copy(0.5);
      g.globalCompositeOperation = "screen";
      g.filter = "blur(" + Math.max(2, h * 0.017) + "px)";
      g.drawImage(scratch, 0, 0, w, h);
      break;
    case "Pixel mosaic":
      copy(1 / (1 + k * Math.max(8, h / 22)));
      g.imageSmoothingEnabled = false;
      g.globalAlpha = 1;
      g.drawImage(scratch, 0, 0, w, h);
      break;
    case "Snow":
      g.fillStyle = "white";
      for (let i = 0; i < 100; i++) {
        g.beginPath();
        g.arc(
          w * (rand(i) + 0.03 * Math.sin(t + i)),
          h * ((rand(i + 199) + t * (0.13 + 0.22 * rand(i))) % 1),
          Math.max(1, h * 0.006 * rand(i + 100)),
          0,
          Math.PI * 2,
        );
        g.fill();
      }
      break;
    case "Split screen":
      copy();
      for (let i = 0; i < 3; i++)
        g.drawImage(scratch, w / 3, 0, w / 3, h, (i * w) / 3, 0, w / 3, h);
      break;
    case "Prism":
      copy();
      g.globalCompositeOperation = "screen";
      g.globalAlpha = k * 0.48;
      g.filter = "hue-rotate(132deg) saturate(2)";
      g.drawImage(scratch, w * 0.048 * Math.cos(3 * t), 0);
      break;
  }
  g.restore();
}

function laneControls(rows) {
  for (const k of Object.keys(rows)) {
    const b = $(k + "Label"),
      track = $(k),
      n = rows[k].length;
    b.disabled = n < 2;
    b.title = n < 2 ? b.dataset.name : "Show next overlapping row";
    const update = () => {
      b.textContent =
        b.dataset.name +
        (n > 1 ? " " + (1 + Math.round(track.scrollTop / 34)) + "/" + n : "");
    };
    track.onscroll = update;
    b.onclick = () => {
      if (n > 1)
        track.scrollTop = ((Math.round(track.scrollTop / 34) + 1) % n) * 34;
    };
    update();
  }
}
