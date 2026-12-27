"use strict";
const retroCuts = [
  "Tape roll",
  "CRT off",
  "Film burn",
  "VHS tear",
  "Slide reel",
  "Instant print",
  "Film leader",
  "VCR rewind",
  "Dust dissolve",
  "Arcade pixels",
];
const quickCuts = [
  "Crash zoom",
  "Whip pan",
  "Snap tilt",
  "Trapdoor",
  "Slice shift",
  "Tunnel",
  "Color split",
  "Bounce cut",
  "Spin rush",
  "Stair jump",
];
const newCuts = [...retroCuts, ...quickCuts];
effects.push(...newCuts);
// The same compositor is used for small cards, playback and recording.
const cutBuffers = [
  document.createElement("canvas"),
  document.createElement("canvas"),
];
function rapidCut(g, fx, p, prev, old, next, el) {
  const { width: w, height: h } = g.canvas;
  const [before, after] = cutBuffers;
  for (const [buf, clip, media] of [
    [before, prev, old],
    [after, next, el],
  ]) {
    if (buf.width !== w || buf.height !== h) {
      buf.width = w;
      buf.height = h;
    }
    const b = buf.getContext("2d");
    b.fillStyle = "#070709";
    b.fillRect(0, 0, w, h);
    paint(clip, media, w, h, 0, b);
  }
  const q = 1 - p,
    k = Math.sin(Math.PI * p),
    side = p < 0.5 ? 1 : -1,
    current = p < 0.5 ? before : after;
  const rand = (i) => Math.abs(Math.sin(i * 37.7 + 5.3) * 1357) % 1;
  const image = (buf, x = 0, y = 0) => g.drawImage(buf, x, y, w, h);
  const fill = (color, a = 1) => {
    g.save();
    g.globalAlpha = a;
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    g.restore();
  };
  function centered(buf, scale, angle = 0) {
    g.save();
    g.translate(w / 2, h / 2);
    g.rotate(angle);
    g.scale(scale, scale);
    image(buf, -w / 2, -h / 2);
    g.restore();
  }
  g.save();
  fill("#090912");
  switch (fx) {
    case "Tape roll":
    case "Slide reel": {
      const y = p * h;
      image(before, 0, -y);
      image(after, 0, h - y);
      if (fx === "Tape roll") {
        g.fillStyle = "#d6ffe788";
        g.fillRect(0, h - y - h * 0.025, w, h * 0.05);
        applyFX(g, "Scan lines", p, 95 * k);
      } else {
        g.fillStyle = "#090912";
        g.fillRect(0, h - y - h * 0.04, w, h * 0.08);
        applyFX(g, "Film gate", p, 100 * k);
      }
      break;
    }
    case "CRT off": {
      const s = Math.abs(1 - 2 * p);
      g.translate(w / 2, h / 2);
      g.scale(Math.min(1, 0.03 + s * 4), Math.max(0.005, s * s));
      image(current, -w / 2, -h / 2);
      g.fillStyle = "rgba(190,255,240," + k ** 6 + ")";
      g.fillRect(-w / 2, -h / 2, w, h);
      break;
    }
    case "Film burn": {
      image(before);
      g.globalAlpha = p;
      image(after);
      g.globalAlpha = k;
      g.globalCompositeOperation = "screen";
      const gradient = g.createRadialGradient(
        w * p,
        h * 0.62,
        0,
        w * p,
        h * 0.62,
        w * 0.92,
      );
      gradient.addColorStop(0, "#fffccc");
      gradient.addColorStop(0.26, "#ff872a");
      gradient.addColorStop(0.58, "#d4180d");
      gradient.addColorStop(1, "#130000");
      g.fillStyle = gradient;
      g.fillRect(0, 0, w, h);
      break;
    }
    case "VHS tear":
    case "Slice shift": {
      const n = fx === "VHS tear" ? 36 : 6;
      for (let i = 0; i < n; i++) {
        const y = (h * i) / n,
          lag = rand(i + 11) * 0.32,
          u = clamp((p - lag) / 0.68, 0, 1),
          sign = i % 2 ? 1 : -1;
        if (fx === "VHS tear") {
          const shift = Math.sin(i * 9 + p * 21) * k * w * 0.08;
          g.drawImage(
            u > 0.5 ? after : before,
            0,
            y,
            w,
            h / n,
            shift - w * 0.08 * k,
            y,
            w * (1 + 0.16 * k),
            h / n + 1,
          );
        } else {
          g.drawImage(before, 0, y, w, h / n, sign * w * u, y, w, h / n + 1);
          g.drawImage(
            after,
            0,
            y,
            w,
            h / n,
            sign * w * (u - 1),
            y,
            w,
            h / n + 1,
          );
        }
      }
      if (fx === "VHS tear") applyFX(g, "VHS", p, 80 * k);
      break;
    }
    case "Instant print":
      image(before);
      g.translate(w / 2, h / 2);
      g.rotate(-0.45 * q);
      g.scale(p, p);
      g.fillStyle = "#fff9e9";
      g.fillRect(-w * 0.53, -h * 0.55, w * 1.06, h * 1.13);
      image(after, -w / 2, -h / 2);
      break;
    case "Film leader":
      image(current);
      fill("#c1ae82", 0.86 * k);
      g.globalAlpha = k;
      g.strokeStyle = "#241e1b";
      g.lineWidth = h * 0.009;
      g.beginPath();
      g.arc(w / 2, h / 2, h * 0.4, 0, Math.PI * 2);
      g.moveTo(w / 2, h / 2);
      g.lineTo(w / 2 + h * Math.sin(p * 6.28), h / 2 - h * Math.cos(p * 6.28));
      g.stroke();
      g.fillStyle = "#201b19";
      g.font = "bold " + h * 0.53 + "px Arial";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(String(3 - Math.floor(p * 2.99)), w / 2, h / 2);
      break;
    case "VCR rewind":
      centered(current, 1 + 0.15 * k);
      g.globalAlpha = 0.33 * k;
      image(current, -w * k * 0.14);
      g.globalAlpha = k;
      g.fillStyle = "#fff";
      for (let i = 0; i < 2; i++) {
        let x = w * (0.39 + i * 0.14);
        g.beginPath();
        g.moveTo(x, h * 0.5);
        g.lineTo(x + w * 0.12, h * 0.35);
        g.lineTo(x + w * 0.12, h * 0.65);
        g.fill();
      }
      break;
    case "Dust dissolve":
      image(before);
      g.globalAlpha = p;
      image(after);
      g.globalAlpha = k;
      applyFX(g, "Old film", p, k * 92);
      break;
    case "Arcade pixels":
      image(current);
      applyFX(g, "Pixel mosaic", p, k * 100);
      break;
    case "Crash zoom":
      centered(current, 1 + k * k * 1.3);
      applyFX(g, "Zoom trail", p, k * 100);
      break;
    case "Whip pan":
      g.filter = "blur(" + k * h * 0.016 + "px)";
      image(before, -w * p);
      image(after, w * q);
      break;
    case "Snap tilt":
      centered(current, 1 + 0.65 * k, side * k * 0.35);
      break;
    case "Trapdoor":
      image(after);
      g.scale(1, q);
      image(before);
      break;
    case "Tunnel":
      centered(before, 1 + p);
      centered(after, p, p < 1 ? -0.24 * q : 0);
      break;
    case "Color split":
      image(before);
      g.globalAlpha = p;
      image(after);
      g.globalAlpha = 1;
      applyFX(g, "Prism", p, k * 100);
      break;
    case "Bounce cut":
      image(before);
      image(after, 0, -h * q * Math.abs(Math.cos(p * 5.1)));
      break;
    case "Spin rush":
      centered(current, 1 + k * 1.1, side * k * Math.PI);
      break;
    case "Stair jump":
      for (let i = 0; i < 7; i++) {
        const x = (i * w) / 7,
          y = h * clamp(p * 1.5 - i / 12, 0, 1);
        g.drawImage(before, x, 0, w / 7, h, x, -y, w / 7 + 1, h);
        g.drawImage(after, x, 0, w / 7, h, x, h - y, w / 7 + 1, h);
      }
      break;
  }
  g.restore();
}
const stars = new Set();
try {
  for (const s of JSON.parse(localStorage.getItem("gmx-stars") || "[]"))
    stars.add(s);
} catch {}
let favOnly = false;
function favoriteCard(b, label) {
  b.dataset.title = label;
  const star = document.createElement("span");
  star.className = "star";
  star.title = "Favorite";
  star.setAttribute("aria-label", "Favorite " + label);
  star.classList.toggle("saved", stars.has(label));
  star.onclick = (e) => {
    e.stopPropagation();
    if (stars.has(label)) stars.delete(label);
    else stars.add(label);
    star.classList.toggle("saved", stars.has(label));
    try {
      localStorage.setItem("gmx-stars", JSON.stringify([...stars]));
    } catch {}
    filterGallery();
  };
  b.append(star);
}
function filterGallery() {
  const q = $("findLook").value.trim().toLowerCase(),
    group = $("collection").value;
  let count = 0;
  for (const b of document.querySelectorAll("#tiles button,#looks button")) {
    const name = b.dataset.title;
    b.hidden =
      !name.toLowerCase().includes(q) ||
      (favOnly && !stars.has(name)) ||
      (!$("gallery").hidden &&
        ((group === "Retro" && !retroCuts.includes(name)) ||
          (group === "Fast" && !quickCuts.includes(name))));
    if (!b.hidden) count++;
  }
  $("noLook").hidden = !!count;
}
function setupGallery(id) {
  const panel = $(id === "effects" ? "gallery" : "presets");
  panel.prepend($("lookBar"));
  $("collection").hidden = id !== "effects";
  $("findLook").value = "";
  $("findLook").placeholder =
    id === "effects" ? "Find transition" : "Search previews";
  $("durationTools").hidden = id !== "effects";
  $("batchLook").hidden = id === "effects";
  $("batchLook").onclick = () => copyLook(id);
  $("collection").value = "All";
  panel.scrollTop = 0;
  filterGallery();
}
function copyLook(id) {
  if (!clips.includes(selected)) return say("Select a main clip first");
  checkpoint();
  const fields =
    id === "filters"
      ? ["filter", "brightness", "contrast", "hue", "saturation", "blur"]
      : id === "motion"
        ? ["enter", "exit", "motionTime", "loop"]
        : ["effect", "power"];
  for (const c of clips) for (const field of fields) c[field] = selected[field];
  refresh();
  say("Applied to " + clips.length + " clips · Ctrl+Z to undo");
}
function applyCuts(mix) {
  if (clips.length < 2)
    return say("Add at least two clips to the main sequence");
  const pool = [...$("tiles").querySelectorAll("button:not([hidden])")]
    .map((b) => b.dataset.title)
    .filter((name) => name !== "Cut");
  if (mix && !pool.length)
    return say("Choose a collection with visible transitions");
  if (!mix && clips.indexOf(selected) < 1)
    return say("Select clip 2 or later and choose a transition");
  checkpoint();
  for (let i = 1; i < clips.length; i++) {
    const c = clips[i];
    c.fx = mix ? pool[(i - 1) % pool.length] : selected.fx;
    c.length = Math.min(+$("cutLength").value, duration(c));
  }
  refresh();
  say("Applied to " + (clips.length - 1) + " cuts · Ctrl+Z to undo");
}
$("findLook").oninput = $("collection").onchange = filterGallery;
$("favOnly").onclick = () => {
  $("favOnly").classList.toggle("active", (favOnly = !favOnly));
  filterGallery();
};
$("mixCuts").onclick = () => applyCuts(true);
$("repeatCut").onclick = () => applyCuts(false);
$("cutLength").onchange = () => {
  if (clips.indexOf(selected) > 0) {
    checkpoint();
    selected.length = +$("cutLength").value;
    refresh();
  }
};
function jumpEdit(dir) {
  const stops = [0, ...clips.map(start), total()].filter((t) =>
    dir > 0 ? t > time + 0.015 : t < time - 0.015,
  );
  if (!stops.length) return;
  pause();
  time = dir > 0 ? Math.min(...stops) : Math.max(...stops);
  selected =
    clips.find((c) => Math.abs(time - start(c)) < 0.005) || clips.at(-1);
  refresh();
  reveal(time);
}
let previewEnd = Infinity;
function previewCut() {
  const i = clips.indexOf(selected);
  if (i < 1) return say("Select a main clip after the first");
  pause();
  const at = start(selected);
  time = Math.max(start(clips[i - 1]), at - 0.42);
  previewEnd = at + Math.min(duration(selected), selected.length + 0.55);
  play();
}
$("replayCut").onclick = previewCut;
