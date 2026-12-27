"use strict";
const filters = {
  Original: "",
  "Tape 98": "saturate(.78) contrast(.92) sepia(.22) hue-rotate(-12deg)",
  Disposable: "saturate(1.23) contrast(1.19) sepia(.33) brightness(1.07)",
  "Super 8": "sepia(.57) saturate(1.48) contrast(1.27) brightness(.92)",
  "Soft VHS": "contrast(.84) saturate(.76) hue-rotate(-28deg) blur(.65px)",
  "Retro mint": "sepia(.45) hue-rotate(83deg) contrast(.87) saturate(1.45)",
  "Candy cam": "brightness(1.11) saturate(1.41) hue-rotate(-14deg)",
  "Cyber lime": "contrast(1.5) sepia(.43) hue-rotate(55deg) saturate(2.2)",
  "Blue hour": "sepia(.4) hue-rotate(172deg) brightness(.86) contrast(1.19)",
  "Street noir": "saturate(.14) contrast(1.6) brightness(.83)",
  "Desert gold": "sepia(.6) saturate(1.47) brightness(1.12)",
  "Acid pop": "hue-rotate(118deg) saturate(2.2) contrast(1.28)",
  Crushed: "contrast(1.64) brightness(.87) saturate(.76)",
  "Peach soda": "sepia(.32) hue-rotate(-27deg) saturate(1.33) contrast(.93)",
  Cobalt: "sepia(.67) hue-rotate(184deg) saturate(2.2) contrast(1.14)",
  "Faded print": "grayscale(.38) contrast(.73) sepia(.29) brightness(1.08)",
  Storm: "grayscale(.5) brightness(.82) contrast(1.31) hue-rotate(20deg)",
  Afterglow: "sepia(.29) hue-rotate(286deg) saturate(1.92) brightness(1.04)",
  Porcelain: "grayscale(.35) brightness(1.22) contrast(.95)",
  Infrared: "invert(.95) hue-rotate(195deg) contrast(1.55) saturate(1.7)",
  Xerox: "grayscale(1) contrast(3.2) brightness(1.1)",
  Vivid: "saturate(1.65) contrast(1.12)",
  Cinema: "contrast(1.28) saturate(.8) sepia(.18)",
  Lagoon: "hue-rotate(24deg) saturate(1.4)",
  Honey: "sepia(.45) saturate(1.4) brightness(1.08)",
  Chrome: "grayscale(1) contrast(1.5)",
  Memory: "sepia(.85) contrast(.9)",
  Midnight: "brightness(.66) hue-rotate(-18deg) contrast(1.3)",
  Pastel: "brightness(1.2) contrast(.8) saturate(.85)",
  Neon: "saturate(2.5) contrast(1.35)",
  Frost: "saturate(.7) hue-rotate(32deg) brightness(1.13)",
  Rose: "sepia(.35) hue-rotate(312deg) saturate(1.6)",
  Negative: "invert(1)",
  Dream: "blur(2px) saturate(1.2) brightness(1.17)",
  Matte: "grayscale(.5) contrast(.78)",
  Ember: "sepia(.55) hue-rotate(-25deg) contrast(1.2) saturate(2)",
};
const motions = [
  "None",
  "Fade",
  "Pop",
  "Zoom",
  "Rise",
  "Drop",
  "From left",
  "From right",
  "Spin",
  "Bounce",
  "Flip",
  "Swing",
  "Unfold",
  "Snap punch",
  "Kick left",
  "Kick right",
  "Reel drop",
  "Rubber band",
  "Skate",
  "Snap spin",
  "Gate open",
  "Top hinge",
  "Float in",
  "Lens rush",
  "Crash tilt",
  "Whip",
  "Elastic",
  "Barrel",
  "Skew",
  "Corner",
  "Stretch",
  "Flutter",
  "Tilt up",
  "Spiral",
];
const loops = [
  "None",
  "Pulse",
  "Float",
  "Rock",
  "Drift",
  "Push in",
  "Pull out",
  "Handheld",
  "Slow orbit",
  "Heartbeat",
  "Side bounce",
];
const textAnimations = [
  "None",
  "Fade",
  "Rise",
  "Pop",
  "Typewriter",
  "Word reveal",
  "Karaoke",
  "Bounce",
  "Slide",
  "Spin",
  "Zoom",
  "Wave",
  "Flicker",
  "Word pop",
  "Word lift",
  "Spotlight",
  "Punch in",
  "Swing",
  "Drop",
  "Blur in",
  "Stretch",
  "Slide right",
  "Heartbeat",
  "Wobble",
  "Flip up",
];
const styles = {
  Clean: {},
  Scoreboard: { box: "#122446", fill: "#6affda", caps: true, font: "Orbitron" },
  Comic: {
    fill: "#ffe52c",
    stroke: "#1d152d",
    font: "Bangers",
    offset: "#e74157",
  },
  Chalk: { box: "#193b35", font: "Permanent Marker" },
  Ice: { fill: "#c9ecff", stroke: "#144280", glow: "#45eaff" },
  Tape: {
    box: "#e9ff56",
    fill: "#140f25",
    caps: true,
    font: "Anton",
    tilt: -0.04,
  },
  Lavender: { fill: "#ecdcff", stroke: "#3c1f78", offset: "#9357eb" },
  Sunset: { gradient: ["#ffed64", "#ff638d"], stroke: "#4e1c29", caps: true },
  Ocean: {
    gradient: ["#a2fff1", "#58b8ff"],
    stroke: "#092e61",
    font: "Archivo Black",
  },
  Retro: {
    font: "Lobster",
    fill: "#ffdb99",
    offset: "#d14559",
    stroke: "#68233c",
  },
  Magazine: { font: "Playfair Display", box: "#f8e6df", fill: "#632037" },
  Terminal: { font: "Space Mono", box: "#101b19", fill: "#66ff8e" },
  Blueprint: { box: "#1746a9", font: "Oswald", caps: true },
  Signature: { font: "Pacifico", glow: "#e9a8ff" },
  Ember: { fill: "#ffab4f", glow: "#ff4500", stroke: "#491200" },
  Shadow: { fill: "#ffffff", offset: "#0f0f18", font: "Montserrat" },
  Subtitle: { stroke: "#101017" },
  Punch: { stroke: "#101017", caps: true },
  Sunshine: { fill: "#ffdc30", stroke: "#120d1a", caps: true },
  Mint: { fill: "#bfff60", stroke: "#151821" },
  Neon: { glow: "#18f7ff" },
  Ribbon: { box: "#7442ed" },
  Label: { box: "#f9f7ed", fill: "#191922" },
  Cinema: { font: "Georgia", box: "#000b" },
  Candy: { stroke: "#b82078", caps: true },
  News: { box: "#d92a43", caps: true },
};
function defaults(c) {
  for (const [key, val] of Object.entries({
    filter: "Original",
    effect: "None",
    power: 65,
    blend: "source-over",
    mask: "Rectangle",
    ease: "Linear",
    matte: "Off",
    tolerance: 40,
    flip: "Off",
    duck: "Off",
    enter: "None",
    exit: "None",
    loop: "None",
    motionTime: 0.55,
    opacity: 100,
    fadeIn: 0,
    fadeOut: 0,
    style: "Clean",
  }))
    c[key] ??= val;
}
const lTrack = (c) =>
  c.kind === "audio" ? "audioTrack" : c.caption ? "captionTrack" : "textTrack";
function transformClip(g, c, w, h) {
  const len = duration(c),
    local = c.sample ?? clamp(time - (c.start ?? start(c)), 0, len),
    p =
      c.ease === "Smooth"
        ? (local / len) ** 2 * (3 - (2 * local) / len)
        : c.ease === "Ease in"
          ? (local / len) ** 2
          : c.ease === "Ease out"
            ? 1 - (1 - local / len) ** 2
            : local / len;
  const point = poseAt(c, local / len);
  const end = c.endPose || c;
  const x = c.keys?.length ? point.x : c.x + (end.x - c.x) * p,
    y = c.keys?.length ? point.y : c.y + (end.y - c.y) * p;
  g.translate(w * (0.5 + x / 100), h * (0.5 + y / 100));
  let z = c.keys?.length
    ? point.scale / c.scale
    : 1 + (end.scale / c.scale - 1) * p;
  const wave = Math.sin(local * Math.PI * 1.5);
  switch (c.loop) {
    case "Handheld":
      g.translate(
        w * 0.012 * Math.sin(local * 13),
        h * 0.016 * Math.cos(local * 17),
      );
      g.rotate(0.009 * Math.sin(local * 6));
      z *= 1.045;
      break;
    case "Slow orbit":
      g.translate(
        w * 0.04 * Math.cos(local * 1.7),
        h * 0.04 * Math.sin(local * 1.7),
      );
      z *= 1.1;
      break;
    case "Heartbeat":
      z *= 1 + 0.12 * Math.max(0, Math.cos(local * 9)) ** 6;
      break;
    case "Side bounce":
      g.translate(w * 0.075 * Math.sin(local * 6), 0);
      z *= 1.16;
      break;
    case "Pulse":
      z *= 1 + 0.06 * wave;
      break;
    case "Float":
      g.translate(0, wave * h * 0.055);
      break;
    case "Rock":
      g.rotate(wave * 0.09);
      break;
    case "Drift":
      g.translate(w * wave * 0.06, 0);
      break;
    case "Push in":
      z *= 1 + 0.25 * p;
      break;
    case "Pull out":
      z *= 1.25 - 0.25 * p;
      break;
  }
  for (const [type, t] of [
    [c.enter, local],
    [c.exit, len - local],
  ]) {
    if (!type || type === "None") continue;
    const f = clamp(t / Math.min(len / 2, c.motionTime || 0.55), 0, 1),
      q = (1 - f) ** 3;
    if (f === 1) continue;
    g.globalAlpha *= 1 - q;
    switch (type) {
      case "Pop":
        z *= 1 - q + 0.18 * Math.sin(f * Math.PI);
        break;
      case "Zoom":
        z *= 1 + q;
        break;
      case "Rise":
        g.translate(0, h * q);
        break;
      case "Drop":
        g.translate(0, -h * q);
        break;
      case "From left":
        g.translate(-w * q, 0);
        break;
      case "From right":
        g.translate(w * q, 0);
        break;
      case "Spin":
        g.rotate(Math.PI * 2 * q);
        z *= 1 - q;
        break;
      case "Bounce":
        g.translate(0, -h * (1 - f) ** 2 * Math.abs(Math.cos(f * 10)));
        break;
      case "Flip":
        g.scale(Math.cos(q * 1.57), 1);
        break;
      case "Swing":
        g.rotate(-0.85 * Math.sin(f * 8) * (1 - f));
        break;
      case "Unfold":
        g.scale(1, 1 - q);
        break;
      case "Snap punch":
        z *= 1 + 1.9 * q - 0.12 * Math.sin(Math.PI * f);
        break;
      case "Kick left":
      case "Kick right": {
        const sign = type === "Kick left" ? 1 : -1;
        g.translate(w * sign * q, -h * 0.14 * Math.sin(f * Math.PI));
        g.rotate(0.24 * sign * q);
        break;
      }
      case "Reel drop":
        g.translate(0, -h * q * 1.2);
        g.scale(1, 1 + q * 0.5);
        break;
      case "Rubber band": {
        const e = 0.34 * Math.sin(17 * f) * (1 - f);
        g.scale(1 + e, 1 - e);
        break;
      }
      case "Skate":
        g.translate(w * q * 0.8, h * q * 0.35);
        g.transform(1, 0.12 * q, -q * 0.6, 1, 0, 0);
        break;
      case "Snap spin":
        g.rotate(Math.PI * q * 0.55);
        z *= 1 + 0.58 * q;
        break;
      case "Gate open":
        g.scale(1 - q, 1 + 0.45 * q);
        break;
      case "Top hinge":
        g.translate(0, -h * 0.5 * q);
        g.scale(1, 1 - q);
        break;
      case "Float in":
        g.translate(w * 0.14 * Math.sin(Math.PI * f), h * (1 - f) ** 2);
        g.rotate(-0.2 * q);
        break;
      case "Lens rush":
        z *= 1 + Math.pow(1 - f, 5) * 3;
        break;
      case "Crash tilt":
        g.rotate(-q * 0.64);
        g.translate(0, h * 0.2 * q);
        z *= 1 + q * 1.4;
        break;
      case "Elastic":
        z *= 1 - q + 0.28 * Math.sin(14 * f) * (1 - f);
        break;
      case "Barrel":
        g.rotate(-Math.PI * q);
        g.translate(-q * w, 0);
        break;
      case "Skew":
        g.transform(1, 0, -q, 1, 0, 0);
        break;
      case "Corner":
        g.translate((-w * q) / 2, (-h * q) / 2);
        z *= 1 - q;
        break;
      case "Stretch":
        g.scale(1 + 2 * q, 1 - q);
        break;
      case "Flutter":
        g.rotate(0.4 * (1 - f) * Math.sin(22 * f));
        g.translate(0, -q * h);
        break;
      case "Tilt up":
        g.translate(0, q * h);
        g.rotate(q * 0.55);
        break;
      case "Spiral":
        g.rotate(-Math.PI * 3 * q);
        z *= 1 + q;
        break;
      case "Whip":
        g.translate(q * w, 0);
        g.rotate(-q * 0.6);
        break;
    }
  }
  g.scale(z, z);
}
function renderTitle(l, t, w, h, ctx = canvas.getContext("2d")) {
  const size = (Math.min(w, h) * l.size) / 100,
    A = l.animation,
    S = styles[l.style] || {};
  const a = clamp(Math.min(t, duration(l) - t) / 0.24, 0, 1),
    p = t / duration(l);
  ctx.save();
  ctx.translate((w * l.x) / 100, (h * l.y) / 100);
  if (A !== "None" && A !== "Karaoke") ctx.globalAlpha = a;
  if (A === "Rise") ctx.translate(0, h * 0.1 * (1 - a));
  if (A === "Pop") ctx.scale(a, a);
  if (A === "Spin") ctx.rotate((1 - a) * Math.PI);
  if (A === "Bounce")
    ctx.translate(0, -size * Math.abs(Math.sin(13 * t)) * Math.exp(-2 * t));
  if (A === "Slide") ctx.translate(w * (a - 1) * 0.5, 0);
  if (A === "Wave") ctx.translate(0, size * 0.18 * Math.sin(9 * t));
  if (A === "Zoom") ctx.scale(1 + p * 0.22, 1 + p * 0.22);
  if (A === "Flicker" && t < 0.4)
    ctx.globalAlpha *= 0.6 + 0.4 * Math.cos(t * 60);
  if (S.tilt) ctx.rotate(S.tilt);
  if (A === "Punch in") ctx.scale(2 - a, 2 - a);
  if (A === "Swing") ctx.rotate(0.24 * Math.sin(t * 11) * Math.exp(-2 * t));
  if (A === "Drop") ctx.translate(0, -h * 0.38 * (1 - a));
  if (A === "Blur in") ctx.filter = "blur(" + size * (1 - a) * 0.32 + "px)";
  if (A === "Stretch") ctx.scale(1 + (1 - a) * 0.65, a);
  if (A === "Slide right") ctx.translate(w * (1 - a) * 0.65, 0);
  if (A === "Heartbeat") {
    const z = 1 + 0.15 * Math.pow(Math.sin(6 * t), 8);
    ctx.scale(z, z);
  }
  if (A === "Wobble") ctx.rotate(0.095 * Math.sin(7 * t));
  if (A === "Flip up") ctx.scale(1, Math.sin(a * Math.PI * 0.5));
  const face = l.font !== "Arial" ? l.font : S.font || l.font;
  ctx.font = "900 " + size + "px " + face;
  ctx.textBaseline = "middle";
  const text = S.caps ? l.text.toUpperCase() : l.text,
    words = text.split(/\s+/);
  const full = ctx.measureText(text).width || 1;
  ctx.scale(Math.min(1, (w * 0.92) / full), 1);
  if (S.box || l.background === "On") {
    ctx.fillStyle = S.box || "#000b";
    ctx.fillRect(
      -full / 2 - size * 0.2,
      -size * 0.67,
      full + size * 0.4,
      size * 1.34,
    );
  }
  ctx.lineJoin = "round";
  ctx.lineWidth = size * 0.14;
  ctx.strokeStyle = S.stroke || "transparent";
  ctx.shadowColor = S.glow || "#0009";
  ctx.shadowBlur = size * (S.glow ? 0.34 : 0.07);
  let ink = S.fill || l.color;
  if (S.gradient) {
    ink = ctx.createLinearGradient(0, -size * 0.5, 0, size * 0.5);
    ink.addColorStop(0, S.gradient[0]);
    ink.addColorStop(1, S.gradient[1]);
  }
  function write(str, x, color) {
    if (S.offset) {
      ctx.fillStyle = S.offset;
      ctx.fillText(str, x + size * 0.06, size * 0.1);
    }
    if (S.stroke) ctx.strokeText(str, x, 0);
    ctx.fillStyle = color || ink;
    ctx.fillText(str, x, 0);
  }
  if (["Karaoke", "Word lift", "Word pop", "Spotlight"].includes(A)) {
    let x = -full / 2;
    const active =
      l.timings?.length === words.length
        ? l.timings.findIndex(([a, b]) => t >= a && t < b)
        : Math.floor(p * words.length);
    words.forEach((word, i) => {
      ctx.save();
      const width = ctx.measureText(word).width;
      ctx.translate(x + width / 2, 0);
      if (i === active && A === "Word lift") ctx.translate(0, -size * 0.32);
      if (i === active && A === "Word pop") ctx.scale(1.14, 1.14);
      if (i !== active && A === "Spotlight") ctx.globalAlpha *= 0.3;
      write(
        word,
        -width / 2,
        i === active && A === "Karaoke" ? "#73ffe4" : null,
      );
      ctx.restore();
      x += ctx.measureText(word + " ").width;
    });
  } else {
    const progress = clamp(p * 1.45, 0, 1);
    write(
      A === "Typewriter"
        ? Array.from(text)
            .slice(0, Math.ceil(progress * Array.from(text).length))
            .join("")
        : A === "Word reveal"
          ? words.slice(0, Math.ceil(progress * words.length)).join(" ")
          : text,
      -full / 2,
    );
  }
  ctx.restore();
}
function updateMute() {
  $("mute").disabled = !["video", "audio"].includes(selected?.kind);
  $("mute").textContent =
    selected?.muted || selected?.volume === 0 ? "Unmute" : "Mute";
}
function toggleMute() {
  if (!$("mute").disabled) {
    checkpoint();
    if (selected.volume === 0) {
      selected.volume = 100;
      selected.muted = false;
    } else selected.muted = !selected.muted;
    refresh();
  }
}
$("mute").onclick = toggleMute;
canvas.onpointerdown = (e) => {
  if (!clips.length || modal.open) return;
  pause();
  const r = canvas.getBoundingClientRect(),
    s = Math.min(r.width / canvas.width, r.height / canvas.height),
    w = canvas.width * s,
    h = canvas.height * s;
  const x = ((e.clientX - r.left - r.width / 2) / w) * 100,
    y = ((e.clientY - r.top - r.height / 2) / h) * 100;
  if (Math.abs(x) > 50 || Math.abs(y) > 50) return;
  const active = layers.filter(
    (c) =>
      c.kind !== "audio" && time >= c.start && time < c.start + duration(c),
  );
  const hit = active.reverse().find((c) => {
    if (c.kind === "text")
      return (
        Math.abs(x + 50 - c.x) < Math.min(48, c.size * c.text.length * 0.29) &&
        Math.abs(y + 50 - c.y) < c.size
      );
    const point = poseAt(c, clipFraction(c));
    const im = getPlayer(c),
      iw = im.videoWidth || im.width,
      ih = im.videoHeight || im.height,
      k = (Math.min(w / iw, h / ih) * point.scale) / 2;
    return (
      Math.abs(x - point.x) <= (k * iw) / w &&
      Math.abs(y - point.y) <= (k * ih) / h
    );
  });
  const c =
    hit || clips.find((c) => time < start(c) + duration(c)) || clips.at(-1);
  checkpoint();
  selected = c;
  if (c.keys?.length) {
    const { x, y, scale } = poseAt(c, clipFraction(c));
    Object.assign(c, { x, y, scale });
  }
  const x0 = c.x,
    y0 = c.y,
    lo = c.kind === "text" ? 0 : -100;
  canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = (ev) => {
    c.x = clamp(x0 + ((ev.clientX - e.clientX) * 100) / w, lo, 100);
    c.y = clamp(y0 + ((ev.clientY - e.clientY) * 100) / h, lo, 100);
    if (c.keys?.length) savePose(c);
    draw();
  };
  canvas.onlostpointercapture = () => {
    canvas.onpointermove = null;
    refresh();
  };
  refresh();
};
// Small preview canvases reuse the actual compositing functions.
function sample(cool) {
  const el = document.createElement("canvas");
  el.width = 184;
  el.height = 104;
  const g = el.getContext("2d"),
    sky = g.createLinearGradient(0, 0, 0, 100);
  sky.addColorStop(0, cool ? "#4129ac" : "#dc3878");
  sky.addColorStop(1, cool ? "#5afbea" : "#ffcf57");
  g.fillStyle = sky;
  g.fillRect(0, 0, 184, 104);
  g.fillStyle = cool ? "#aefffb" : "#fff3ad";
  g.beginPath();
  g.arc(cool ? 52 : 128, 40, 22, 0, 7);
  g.fill();
  for (let j = 0; j < 3; j++) {
    g.fillStyle = cool
      ? ["#4f63bc", "#303081", "#171543"][j]
      : ["#ba537a", "#823967", "#371e48"][j];
    g.beginPath();
    g.moveTo(0, 104);
    for (let x = 0; x <= 184; x += 2)
      g.lineTo(
        x,
        54 +
          j * 17 +
          13 * Math.sin(x / 22 + j * 8 + Number(cool)) +
          5 * Math.cos(x / 7),
      );
    g.lineTo(184, 104);
    g.fill();
  }
  return el;
}
const first = sample(false),
  second = sample(true);
const dummy = {
  kind: "image",
  x: 0,
  y: 0,
  scale: 100,
  rotation: 0,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  hue: 0,
  blur: 0,
  in: 0,
  out: 2,
  speed: 1,
  sample: 0,
  motionTime: 1,
};
let previews = [];
function card(container, label, action, render) {
  const b = button(label, action),
    el = document.createElement("canvas");
  el.width = 184;
  el.height = 104;
  b.prepend(el);
  if (container.id === "tiles" || container.id === "looks")
    favoriteCard(b, label);
  container.append(b);
  previews.push({ el, render });
  render(el.getContext("2d"), 0.52);
}
setInterval(() => {
  if (modal.open || document.hidden || (playing && $("subs").hidden)) return;
  for (const { el, render } of previews) {
    const r = el.getBoundingClientRect();
    if (
      r.height &&
      r.top < el.closest("section").getBoundingClientRect().bottom &&
      r.bottom > el.closest("section").getBoundingClientRect().top
    )
      render(el.getContext("2d"), (performance.now() % 2100) / 2100);
  }
}, 75);
function chooseVisual(key, value) {
  if (!["image", "video"].includes(selected?.kind))
    return say("Select an image or video first");
  if (key === "fx" && clips.indexOf(selected) < 1)
    return say("Select clip 2 or later");
  checkpoint();
  selected[key] = value;
  if (key === "fx") selected.length = +$("cutLength").value;
  for (const btn of document.querySelectorAll("#tiles button,#looks button"))
    btn.classList.toggle("picked", btn.dataset.title === value);
  time = selected.start ?? start(selected);
  refresh();
  if (key === "fx") previewCut();
  else if (key !== "filter") play();
}
function tab(id) {
  const map = {
    media: "library",
    bench: "utilities",
    layouts: "quick",
    recover: "drafts",
    effects: "gallery",
    filters: "presets",
    visualFX: "presets",
    motion: "presets",
    sound: "music",
    captions: "subs",
  };
  for (const pane of new Set(Object.values(map)))
    $(pane).hidden = map[id] !== pane;
  for (const key of Object.keys(map))
    $(key).classList.toggle("active", key === id);
  previews = [];
  $("tiles").replaceChildren();
  $("looks").replaceChildren();
  if (id === "captions") captionTab(category);
  if (id === "effects")
    for (const fx of [
      ...newCuts,
      ...effects.filter((f) => !newCuts.includes(f)),
    ])
      card(
        $("tiles"),
        fx,
        () => chooseVisual("fx", fx),
        (g, t) => {
          const f = clamp((t - 0.22) * 1.8, 0, 1);
          if (f === 0 || (fx === "Cut" && f < 0.5)) g.drawImage(first, 0, 0);
          else if (f === 1 || fx === "Cut") g.drawImage(second, 0, 0);
          else
            transition(dummy, { ...dummy, fx }, second, 184, 104, f, g, first);
        },
      );
  if (id === "visualFX") {
    $("heading").textContent = "Video effects";
    for (const effect of videoEffects)
      card(
        $("looks"),
        effect,
        () => {
          if (!clips.includes(selected))
            return say("Select a clip on the Media row");
          chooseVisual("effect", effect);
        },
        (g, t) => {
          g.drawImage(first, 0, 0);
          applyFX(g, effect, t * 2, 80);
        },
      );
  }
  if (id === "filters" || id === "motion") {
    $("heading").textContent =
      id === "motion" ? "Animate in · set exit in Inspector" : "Clip filters";
    const key = id === "motion" ? "enter" : "filter";
    for (const v of id === "motion" ? motions : Object.keys(filters))
      card(
        $("looks"),
        v,
        () => chooseVisual(key, v),
        (g, t) => {
          g.clearRect(0, 0, 184, 104);
          paint({ ...dummy, [key]: v, sample: t * 1.6 }, first, 184, 104, 0, g);
        },
      );
  }
  if (["effects", "motion", "filters", "visualFX"].includes(id))
    setupGallery(id);
}
for (const id of [
  "media",
  "effects",
  "filters",
  "motion",
  "sound",
  "captions",
  "visualFX",
])
  $(id).onclick = () => tab(id);
function pick(accept, fn) {
  const input = $("pick");
  input.accept = accept;
  input.value = "";
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    if (loading || mic) return say("Finish recording or processing first");
    loading = true;
    pause();
    try {
      await fn(file);
    } catch (e) {
      say(e.message);
    } finally {
      loading = false;
    }
  };
  input.click();
}
$("overlay").onclick = () =>
  pick("image/*", async (file) => {
    const a = await readAsset(file);
    showAsset(a);
    checkpoint();
    selected = {
      ...dummy,
      id: uid(),
      asset: a.id,
      start: time,
      out: 3,
      scale: 44,
      overlay: true,
    };
    delete selected.sample;
    layers.push(selected);
    refresh();
  });
$("song").onclick = () =>
  pick("audio/*", async (file) => {
    const a = await readAsset(file);
    showAsset(a);
    add(a);
  });
async function decode(file) {
  setupAudio();
  try {
    return await audio.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw Error("No readable audio. Try an AAC, WAV or Opus source.");
  }
}
function wav(buf, from = 0, to = buf.duration) {
  const n = Math.min(2, buf.numberOfChannels),
    rate = buf.sampleRate;
  const start = Math.floor(from * rate),
    frames = Math.min(buf.length, Math.round(to * rate)) - start;
  if (frames <= 0) throw Error("Empty audio selection");
  const data = new DataView(new ArrayBuffer(44 + frames * n * 2));
  function tag(i, str) {
    for (const c of str) data.setUint8(i++, c.charCodeAt(0));
  }
  const short = (i, x) => data.setInt16(i, x, true),
    long = (i, x) => data.setUint32(i, x, true);
  tag(0, "RIFF");
  long(4, data.byteLength - 8);
  tag(8, "WAVEfmt ");
  long(16, 16);
  short(20, 1);
  short(22, n);
  long(24, rate);
  long(28, rate * n * 2);
  short(32, n * 2);
  short(34, 16);
  tag(36, "data");
  long(40, frames * n * 2);
  for (let j = 0; j < n; j++) {
    const ch = buf.getChannelData(j);
    for (let i = 0; i < frames; i++)
      short(
        44 + 2 * (i * n + j),
        Math.round(clamp(ch[start + i], -1, 1) * 32767),
      );
  }
  return new Blob([data], { type: "audio/wav" });
}
$("extract").onclick = () => {
  setupAudio();
  audio.resume();
  pick("video/*,.mkv,.mov,.m4v,.webm,.mp4,.avi", (f) => extract(f));
};
async function selectedSound(save) {
  if (loading || mic) return say("Finish recording or processing first");
  const c = selected;
  if (c?.kind !== "video" && !(save && c?.kind === "audio"))
    return say("Select a " + (save ? "video or audio" : "video") + " clip");
  loading = true;
  pause();
  try {
    await extract(assets.get(c.asset).file, c, save);
  } finally {
    loading = false;
  }
}
$("detach").onclick = () => selectedSound(false);
$("wav").onclick = () => selectedSound(true);
for (const v of Object.keys(styles)) $("style").add(new Option(v, v));
for (const v of textAnimations) $("anim").add(new Option(v, v));
$("style").value = "Subtitle";
$("anim").value = "None";
function captionStyle() {
  return {
    style: $("style").value,
    animation: $("anim").value,
    font: $("typeface").value,
  };
}
function addLines(lines, clip = null) {
  if (!lines.length) throw Error("No captions found");
  checkpoint();
  if (clip) layers = layers.filter((l) => l.sourceClip !== clip.id);
  const cues = lines.map(({ text, start, end, timings }) => ({
    timings,
    sourceClip: clip?.id,
    id: uid(),
    kind: "text",
    caption: true,
    text,
    start,
    in: 0,
    out: Math.max(0.05, end - start),
    speed: 1,
    size: 6.5,
    color: "#ffffff",
    x: 50,
    y: 82,
    font: "Arial",
    background: "Off",
    ...captionStyle(),
  }));
  layers.push(...cues);
  selected = cues[0];
  time = Math.min(total(), selected.start + 0.15);
  refresh();
  say("Captions ready · Open Captions to edit");
  $("status").textContent =
    cues.length +
    (cues.length === 1 ? " caption" : " captions") +
    " added. Review the timing and spelling.";
}
function cues() {
  return layers.filter((c) => c.caption).sort((a, b) => a.start - b.start);
}
function updateLines() {
  $("lines").replaceChildren();
  for (const c of cues())
    $("lines").append(
      button(stamp(c.start) + "  " + c.text, () => {
        pause();
        selected = c;
        time = Math.min(total(), c.start + Math.min(0.28, duration(c) / 2));
        refresh();
      }),
    );
}
$("apply").onclick = () => {
  if (!cues().length) return say("Generate or import captions first");
  checkpoint();
  for (const c of cues()) Object.assign(c, captionStyle());
  say("Applied to " + cues().length + " captions");
  refresh();
};
const srtStamp = (t) =>
  new Date(Math.round(t * 1000)).toISOString().slice(11, 23).replace(".", ",");
$("srtOut").onclick = () => {
  const list = cues();
  if (!list.length) return say("No subtitle cues yet");
  download(
    new Blob(
      [
        list
          .map(
            (c, i) =>
              i +
              1 +
              "\n" +
              srtStamp(c.start) +
              " --> " +
              srtStamp(c.start + duration(c)) +
              "\n" +
              c.text +
              "\n",
          )
          .join("\n"),
      ],
      { type: "text/plain" },
    ),
    "srt",
  );
};
$("srtIn").onclick = () =>
  pick(".srt", async (f) => {
    const parse = (v) =>
      v
        .replace(",", ".")
        .split(":")
        .reduce((a, b) => 60 * a + Number(b), 0);
    const lines = [];
    for (const block of (await f.text())
      .replace(/\r/g, "")
      .trim()
      .split(/\n\s*\n/)) {
      const m = block.match(/([\d:.,]+)\s*-->\s*([\d:.,]+).*\n([\s\S]+)/);
      if (m && parse(m[2]) > parse(m[1]))
        lines.push({
          start: parse(m[1]),
          end: parse(m[2]),
          text: m[3].replace(/<[^>]+>/g, "").replace(/\n/g, " "),
        });
    }
    addLines(lines);
  });
let speechModel, loadedModel;
async function recognize(samples) {
  const status = $("status");
  const model = $("engine").value;
  if (!speechModel || model !== loadedModel) {
    if (speechModel) {
      await speechModel.dispose();
      speechModel = null;
    }
    status.textContent = "Loading speech engine…";
    const base =
      "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/";
    const { pipeline, env } = await import(base + "transformers.min.js");
    env.allowLocalModels = false;
    env.backends.onnx.wasm.numThreads = 1;
    env.backends.onnx.wasm.wasmPaths = base;
    speechModel = await pipeline(
      "automatic-speech-recognition",
      "onnx-community/whisper-" + model + ".en_timestamped",
      {
        device: "wasm",
        dtype: "q8",
        progress_callback: (e) => {
          if (e.status === "progress" && !speechJob?.cancelled)
            status.textContent =
              "Downloading " +
              e.file.split("/").pop() +
              " " +
              Math.round(e.progress) +
              "%";
        },
      },
    );
  }
  loadedModel = model;
  status.textContent = "Recognizing speech locally · " + model + "…";
  return speechModel(samples, {
    chunk_length_s: 28,
    stride_length_s: 4,
    return_timestamps: "word",
  });
}
$("auto").onclick = () => transcribe(selected);
let speechJob;
$("cancelSpeech").onclick = () => {
  if (!speechJob) return;
  speechJob.cancelled = true;
  loading = false;
  $("cancelSpeech").hidden = true;
  audioNote("Captions stopped. You can record or extract audio now.");
};
async function transcribe(c) {
  if (loading || speechJob || mic) return;
  if (!["video", "audio"].includes(c?.kind))
    return say("Select a video or audio clip first");
  pause();
  loading = true;
  const job = (speechJob = { cancelled: false });
  $("cancelSpeech").hidden = false;
  $("engine").disabled = $("auto").disabled = true;
  const offset = c.start ?? start(c),
    from = c.in,
    to = c.out,
    speed = c.speed;
  try {
    $("status").textContent = "Preparing audio…";
    const buf = await decode(assets.get(c.asset).file);
    const offline = new OfflineAudioContext(
      1,
      Math.ceil((to - from) * 16000),
      16000,
    );
    const source = offline.createBufferSource();
    source.buffer = buf;
    source.connect(offline.destination);
    source.start(0, from, to - from);
    const samples = (await offline.startRendering()).getChannelData(0);
    if (job.cancelled) return;
    // Raise quiet dialogue without clipping or changing the exported audio.
    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    if (peak > 0.002 && peak < 0.7) {
      const gain = Math.min(0.85 / peak, 16);
      for (let i = 0; i < samples.length; i++) samples[i] *= gain;
    }
    const regions = speechRegions(samples);
    const lines = [];
    for (const [i, [begin, end]] of regions.entries()) {
      const section = samples.subarray(begin, end);
      const bounds = speechBounds(section);
      $("status").textContent =
        "Recognizing section " + (i + 1) + " of " + regions.length;
      const result = await recognize(section);
      if (job.cancelled) return;
      const words = (result.chunks || []).filter((w) => w.text.trim());
      for (const word of words) {
        const [a, b] = word.timestamp;
        word.timestamp = [
          clamp(a ?? 0, bounds.start, bounds.end),
          clamp(b ?? bounds.end, bounds.start, bounds.end),
        ];
      }
      lines.push(
        ...phrases(
          words,
          offset + begin / 16000 / speed,
          section.length / 16000,
          speed,
        ),
      );
    }
    if (
      ![...clips, ...layers].includes(c) ||
      c.in !== from ||
      c.out !== to ||
      speed !== c.speed ||
      offset !== (c.start ?? start(c))
    )
      throw Error("Clip changed. Please retry.");
    addLines(lines, c);
    selected = c;
    time = offset;
    refresh();
  } catch (e) {
    if (job.cancelled) return;
    console.error(e);
    say("Open Captions for transcription details");
    $("status").textContent =
      "Caption error: " +
      e.message.slice(0, 125) +
      ". Check internet access or import SRT.";
  } finally {
    if (!job.cancelled) loading = false;
    else $("status").textContent = "Caption job stopped.";
    speechJob = null;
    $("cancelSpeech").hidden = true;
    $("engine").disabled = $("auto").disabled = false;
  }
}
initCaptions();
refresh();

function phrases(chunks, offset, length, speed) {
  const merged = [];
  for (const part of chunks) {
    const previous = merged.at(-1),
      suffix = part.text.trim();
    if (
      previous &&
      ((/^[.,:]\d/.test(suffix) && /\d$/.test(previous.text)) ||
        /^[’']/.test(suffix) ||
        /^[,.;!?]+$/.test(suffix))
    ) {
      previous.text += suffix;
      previous.timestamp[1] = part.timestamp[1] ?? previous.timestamp[1];
    } else merged.push({ ...part, timestamp: [...part.timestamp] });
  }
  chunks = merged;
  const lines = [];
  let group = [];
  function flush() {
    if (!group.length) return;
    const first = group[0].a,
      last = group.at(-1).b;
    lines.push({
      text: group
        .map((w) => w.text)
        .join(" ")
        .replace(/ +([.,!?;:’'])/g, "$1"),
      start: offset + first / speed,
      end: offset + last / speed,
      timings: group.map((w) => [(w.a - first) / speed, (w.b - first) / speed]),
    });
    group = [];
  }
  for (let i = 0; i < chunks.length; i++) {
    const part = chunks[i],
      text = part.text.trim();
    if (!text) continue;
    const a = clamp(part.timestamp[0] ?? 0, 0, length);
    const b = clamp(
      part.timestamp[1] ?? chunks[i + 1]?.timestamp[0] ?? length,
      a,
      length,
    );
    if (
      group.length &&
      (a - group.at(-1).b > 0.42 || a - group[0].a > 2.6 || group.length >= 5)
    )
      flush();
    group.push({ text, a, b });
    if (/[.!?]$/.test(text)) flush();
  }
  flush();
  return lines;
}

// Ignore quiet padding around the clip even when the recognizer starts at zero.
function speechBounds(samples) {
  let start = -1,
    end = 0;
  for (let i = 0; i < samples.length; i += 320) {
    let power = 0;
    for (let j = i; j < Math.min(samples.length, i + 320); j++)
      power += samples[j] * samples[j];
    if (power / 320 > 0.000004) {
      if (start === -1) start = i;
      end = i + 320;
    }
  }
  if (start === -1) throw Error("No audible speech detected");
  return {
    start: Math.max(0, start / 16000 - 0.04),
    end: Math.min(samples.length / 16000, end / 16000 + 0.14),
  };
}

// Recognize separate passages after a long pause, keeping original offsets.
function speechRegions(samples) {
  const blocks = [];
  let begin = -1,
    last = -1;
  function flush() {
    if (begin >= 0 && last - begin >= 960)
      blocks.push([
        Math.max(0, begin - 4800),
        Math.min(samples.length, last + 6400),
      ]);
    begin = -1;
  }
  for (let i = 0; i < samples.length; i += 320) {
    let sum = 0;
    for (let j = i; j < Math.min(i + 320, samples.length); j++)
      sum += samples[j] ** 2;
    if (sum / 320 > 0.000004) {
      if (begin < 0) begin = i;
      last = i + 320;
    } else if (begin >= 0 && i - last > 19200) flush();
  }
  flush();
  if (!blocks.length) throw Error("No audible speech detected");
  return blocks;
}
