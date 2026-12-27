"use strict";
const $ = (id) => document.getElementById(id);
const canvas = document.querySelector("canvas"),
  ctx = canvas.getContext("2d");
const modal = document.querySelector("dialog");
const assets = new Map(),
  players = new Map();
let clips = [],
  layers = [],
  selected,
  time = 0,
  playing = false,
  last = 0;
let past = [],
  future = [],
  audio,
  mix,
  recorder,
  timer,
  loading = false;
const reveals = [
  "Clock",
  "Curtains",
  "Cinema bars",
  "Diagonal",
  "Checker",
  "Iris square",
  "Shutters",
  "Pinwheel",
  "Wave wipe",
  "Steps",
  "Mosaic",
  "Venetian",
];
const effects = [
  "Cut",
  "Dissolve",
  "Fade black",
  "Fade white",
  "Flash",
  "Zoom in",
  "Zoom out",
  "Spin",
  "Shake",
  "Blur",
  "Glitch",
  "Circle",
  "Diamond",
  "Blinds",
  "Pixelate",
  "Light leak",
];
for (const type of ["Slide", "Push", "Wipe"])
  for (const dir of ["left", "right", "up", "down"])
    effects.push(type + " " + dir);
effects.push(...reveals);
const uid = () => crypto.randomUUID();
const duration = (c) => (c.out - c.in) / c.speed;
const total = () =>
  clips.length ? clips.reduce((s, c) => s + duration(c), 0) : Math.max(0,...layers.map(l=>l.start+duration(l)));
const start = (c) =>
  clips.slice(0, clips.indexOf(c)).reduce((s, x) => s + duration(x), 0);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const stamp = (t) =>
  Math.floor(t / 60) +
  ":" +
  String(Math.floor(t % 60)).padStart(2, "0") +
  "." +
  String(Math.floor(t * 100) % 100).padStart(2, "0");
const button = (label, action) => {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = action;
  return b;
};
function say(message) {
  $("toast").textContent = message;
  $("toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").hidden = true), 4000);
}
function snapshot() {
  return JSON.stringify({
    clips,
    layers,
    markers,
    id: selected?.id,
    ratio: $("ratio").value,
  });
}
function checkpoint() {
  pause();
  past.push(snapshot());
  if (past.length > 80) past.shift();
  future = [];
}
function restore(data) {
  pause();
  markers = data.markers || [];
  clips = data.clips;
  layers = data.layers;
  selected = [...clips, ...layers].find((c) => c.id === data.id);
  $("ratio").value = data.ratio;
  resize();
  refresh();
}
function historyStep(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  restore(JSON.parse(from.pop()));
}
$("undo").onclick = () => historyStep(past, future);
$("redo").onclick = () => historyStep(future, past);
function resize(size = phoneMode()?480:720) {
  const [w, h] = $("ratio").value.split(":").map(Number);
  canvas.width = Math.round((size * w) / Math.min(w, h) / 2) * 2;
  canvas.height = Math.round((size * h) / Math.min(w, h) / 2) * 2;
}
$("ratio").onchange = () => {
  pause();
  resize();
  draw();
};
function ready(el, event) {
  return new Promise((resolve, reject) => {
    el.addEventListener(event, resolve, { once: true });
    el.addEventListener(
      "error",
      () => reject(Error("Unsupported media format")),
      { once: true },
    );
  });
}
async function readAsset(file, id = uid()) {
  file=knownMedia(file);
  const light=phoneMode();
  const kind = file.type.split("/")[0];
  if (!["video", "audio", "image"].includes(kind))
    throw Error("Unknown file type");
  const el = document.createElement(kind === "image" ? "img" : kind);
  const url = URL.createObjectURL(file);
  try {
    const wait = mediaReady(el,kind==="image"?"load":light?"loadedmetadata":"loadeddata");
    el.preload = light?"metadata":"auto";
    if(kind==="video"){el.playsInline=true;el.muted=true}
    el.src = url;
    await wait;
    if(light && kind!=="image" && el.duration===Infinity){
      // Some browser recordings omit the container duration.
      try{
        const probe=new Mediabunny.Input({formats:Mediabunny.ALL_FORMATS,source:new Mediabunny.BlobSource(file)});
        try{
          const seconds=await probe.computeDuration();
          if(Number.isFinite(seconds)&&seconds>0)Object.defineProperty(el,"duration",{value:seconds});
        }finally{probe.dispose()}
      }catch{}
    }
    if (kind !== "image" && !(el.duration > 0 && isFinite(el.duration)))
      throw Error("Invalid duration");
    const thumb = document.createElement("canvas");
    thumb.width = 220;
    thumb.height = 120;
    const g = thumb.getContext("2d");
    if (kind === "audio") {
      g.fillStyle = "#ac9aff";
      for (let i = 0; i < 220; i += 5) {
        let h = 10 + 70 * Math.abs(Math.cos(i * 0.078) * Math.sin(i));
        g.fillRect(i, 60 - h / 2, 3, h);
      }
    } else if(kind==="video" && el.readyState<2){
      g.fillStyle="#202a30";g.fillRect(0,0,220,120);g.fillStyle="#c2fa65";g.font="bold 21px sans-serif";g.fillText("▶  "+stamp(el.duration),24,68);
    } else g.drawImage(el, 0, 0, 220, 120);
    const soundInfo={};
    if(kind==="video"&&light){
      soundInfo.soundLabel="Original video sound · Extract to edit separately";
      $("soundState").textContent="Ready · "+file.name;
    }else if(kind==="video"){
      const label=$("soundState");
      label.textContent="Reading audio from "+file.name+"…";
      try{
        const track=await soundtrack(file);
        soundInfo.soundURL=URL.createObjectURL(track.wav);
        soundInfo.soundLabel="Audio attached · Track "+track.track+" of "+track.tracks+" · "+(20*Math.log10(track.peak/32768)).toFixed(1)+" dB peak";
      }catch(error){
        soundInfo.soundLabel=error.message.startsWith("This file") || error.message.includes("only silence")?
          error.message:"Using browser audio. "+error.message;
      }
      label.textContent=soundInfo.soundLabel;
    }
    return {
      ...soundInfo,
      id,
      file,
      kind,
      url,
      el,
      thumb: thumb.toDataURL("image/jpeg", 0.72),
    };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}
function showAsset(a) {
  assets.set(a.id, a);
  if(!phoneMode() || (a.kind==="audio" && a.el.duration<90))queueWave(a);
  const b = button("+ " + a.file.name, () => add(a));
  b.title = "Add " + a.file.name;
  const img = new Image();
  img.src = a.thumb;
  b.prepend(img);
  $("assets").append(b);
}
async function ingest(files) {
  if (loading) return say("Please wait until processing finishes");
  if (modal.open) return;
  const videos = [];
  loading = true;
  for (const file of files) {
    try {
      $("soundState").textContent="Opening "+file.name+"…";
      const a = await readAsset(file);
      if(a.kind!=="video")$("soundState").textContent="Ready · "+file.name;
      showAsset(a);
      add(a);
      if (a.kind === "video") videos.push(selected);
    } catch (e) {
      $("soundState").textContent=e.message; say(file.name + " • " + e.message);
    }
  }
  loading = false;
  if (files.length && selected) window.mobilePane?.("timeline");
  if (videos.length && $("onImport").checked) {
    say("Preparing English captions…");
    for (const video of videos) {
      await transcribe(video);
      if ($("status").textContent === "Caption job stopped.") break;
    }
  }
}
$("import").onclick = $("empty").onclick = () => $("files").click();
$("files").onchange = (e) => {
  ingest([...e.target.files]);
  e.target.value = "";
};
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  ingest([...e.dataTransfer.files]);
};
function add(a) {
  checkpoint();
  const c = {
    id: uid(),
    asset: a.id,
    kind: a.kind,
    in: 0,
    out: a.el.duration || 4,
    speed: 1,
    volume: 100,
    muted: false,
    fx: "Cut",
    length: 0.65,
    fit: "Contain",
    scale: 100,
    x: 0,
    y: 0,
    rotation: 0,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    hue: 0,
    blur: 0,
  };
  if (a.kind === "audio") {
    c.start = time >= total() ? 0 : time;
    layers.push(c);
  } else {
    if(phoneMode() && !clips.length && !layers.length && a.kind==="video" && $("ratio").value==="16:9" && a.el.videoHeight>a.el.videoWidth){
      $("ratio").value="9:16";resize();
    }
    clips.push(c);
    time = start(c);
  }
  selected = c;
  if (
    clips.length === 1 &&
    clips[0].kind === "image" &&
    !clips[0].sized &&
    (a.kind === "audio" || a.kind === "image")
  ) {
    const finish = audioEnd();
    if (finish > total()) {
      clips[0].out = finish;
      fitSequence();
      say("Photo extended to match audio");
    }
  }
  refresh();
  if (clips.includes(c)) reveal(time);
}
$("title").onclick = () => {
  checkpoint();
  if (total() && time >= total() - 0.04) time = Math.max(0,total()-3);
  selected = {
    id: uid(),
    kind: "text",
    text: "Your text",
    start: time,
    in: 0,
    out: 3,
    speed: 1,
    size: 8,
    color: "#ffffff",
    x: 50,
    y: 50,
    font: "Arial",
    animation: "None",
    background: "Off",
  };
  layers.push(selected);
  refresh();
  focusTitle();
  reveal(time);
};
function getPlayer(c) {
  const a = assets.get(c.asset);
  if (c.kind === "image") return a.el;
  if (!players.has(c.id)) {
    const el = document.createElement(c.kind);
    el.preload = "auto";
    el.playsInline = true;
    if(phoneMode() && c.kind==="video"){
      el.muted=true;
      el.onloadedmetadata=()=>{if(!playing && el.readyState<2 && !el.seeking)el.currentTime=Math.min(c.in+.001,c.out)};
    }
    el.src = a.url;
    el.onloadeddata = el.onseeked = () => {
      if (!playing) draw();
    };
    const sound=a.soundURL ? new Audio(a.soundURL) : null;
    if(sound){
      el.muted=true;
      sound.preload="auto";
      sound.onloadedmetadata=()=>{if(!playing)draw()};
    }
    players.set(c.id, { el,sound });
  }
  return players.get(c.id).el;
}
function sync(c, t, active) {
  const picture = getPlayer(c);
  if (c.kind === "image") return picture;
  const p = players.get(c.id);
  const el=p.sound || picture;
  const target = clamp(c.in + t * c.speed, 0, Math.max(0, c.out - 0.002));
  if(p.sound){
    picture.muted=true;
    if(picture.readyState>=1 && !picture.seeking && Math.abs(picture.currentTime-target)>(active ? .14 : .012))
      picture.currentTime=target;
    picture.playbackRate=c.speed;
    if(!active)picture.pause();
    else if(picture.paused && !p.picturePending && !(picture.ended && target>=picture.duration-.08)){
      p.picturePending=true;
      picture.play().catch(e=>{
        if(e.name!=="AbortError"){say("Video playback failed.");if(!recorder)pause()}
      }).finally(()=>p.picturePending=false);
    }
  }
  if (
    el.readyState >= 1 &&
    Math.abs(el.currentTime - target) > (active ? 0.18 : 0.012) &&
    !el.seeking
  )
    el.currentTime = target;
  if (active) {
    if (audio?.state === "running" && !p.node) {
      p.node = audio.createMediaElementSource(el);
      p.gain = audio.createGain();
      p.node.connect(p.gain);
      p.gain.connect(monitorBus);
    }
    let gain = c.muted
      ? 0
      : ((c.volume ?? 100) / 100) *
        Math.max(
          0,
          Math.min(
            1,
            c.fadeIn ? t / c.fadeIn : 1,
            c.fadeOut ? (duration(c) - t) / c.fadeOut : 1,
          ),
        );
    el.muted = !!c.muted;
    if (
      c.duck === "On" &&
      layers.some(
        (l) =>
          l.caption &&
          time >= l.start - 0.08 &&
          time < l.start + duration(l) + 0.1,
      )
    )
      gain *= 0.26;
    if (p.gain) {
      el.volume = 1;
      p.gain.gain.value = gain;
    } else el.volume = clamp(gain, 0, 1);
    el.playbackRate = c.speed;
    if (el.paused && !p.pending && !p.failed && !(el.ended && target>=el.duration-.08)) {
      p.pending = true;
      el.play()
        .catch((e) => {
          if (e.name === "AbortError") return;
          p.failed = true;
          say(
            "Playback failed. Press Play again or try an MP4 with AAC audio.",
          );
          if (!recorder) pause();
        })
        .finally(() => (p.pending = false));
    }
    if (
      c.kind === "video" &&
      !c.muted &&
      !p.sound && !p.warned &&
      t > 0.6 &&
      el.readyState >= 3 &&
      el.webkitAudioDecodedByteCount === 0 &&
      el.audioTracks?.length === 0
    ) {
      p.warned = true;
      say("No supported audio detected. Try AAC or Opus audio.");
    }
  } else el.pause();
  return picture;
}
function paint(c, el, w, h, extraBlur = 0, ctx = canvas.getContext("2d")) {
  const W = el.videoWidth || el.naturalWidth || el.displayWidth || el.width,
    H = el.videoHeight || el.naturalHeight || el.displayHeight || el.height;
  if (!W || (c.kind === "video" && el.readyState < 2)) return;
  const flip = c.rotation % 180 !== 0;
  let k =
    ((c.fit === "Cover" ? Math.max : Math.min)(
      w / (flip ? H : W),
      h / (flip ? W : H),
    ) *
      c.scale) /
    100;
  ctx.save();
  ctx.fillStyle = "black";
  if (!c.overlay && ctx.globalAlpha === 1) ctx.fillRect(0, 0, w, h);
  transformClip(ctx, c, w, h);
  ctx.rotate((c.rotation * Math.PI) / 180);
  if (c.brightness!==100 || c.saturation!==100 || c.contrast!==100 || c.hue || c.blur || extraBlur || filters[c.filter]) {
  ctx.filter =
    "brightness(" +
    c.brightness +
    "%) contrast(" +
    c.contrast +
    "%) saturate(" +
    c.saturation +
    "%) hue-rotate(" +
    c.hue +
    "deg) blur(" +
    ((c.blur + extraBlur) * Math.min(w, h)) / 720 +
    "px)";
  ctx.filter += " " + (filters[c.filter] || "");
  }
  ctx.globalAlpha *= (c.opacity ?? 100) / 100;
  if (c.flip === "Horizontal") ctx.scale(-1, 1);
  if (c.flip === "Vertical") ctx.scale(1, -1);
  if (c.overlay && c.blend) ctx.globalCompositeOperation = c.blend;
  if (c.mask === "Circle" || c.mask === "Oval") {
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      ((c.mask === "Circle" ? Math.min(W, H) : W) * k) / 2,
      ((c.mask === "Circle" ? Math.min(W, H) : H) * k) / 2,
      0,
      0,
      Math.PI * 2,
    );
    ctx.clip();
  }
  if (c.matte && c.matte !== "Off") el = maskFrame(c, el, W, H);
  const box = [W*k,H*k];
  if (ctx.canvas === canvas && !playing) rememberBounds(c,ctx,box);
  if (c.crop) {
    const [left,top,right,bottom] = c.crop;
    ctx.beginPath();
    ctx.rect((left-.5)*box[0],(top-.5)*box[1],(right-left)*box[0],(bottom-top)*box[1]);
    ctx.clip();
  }
  if(typeof Mediabunny!=="undefined" && el instanceof Mediabunny.VideoSample) el.draw(ctx,-W*k/2,-H*k/2,W*k,H*k);
  else ctx.drawImage(el, (-W * k) / 2, (-H * k) / 2, W * k, H * k);
  ctx.restore();
}
// The outgoing frame holds during the incoming clip's entrance. Cuts never shorten the edit.
function transition(
  prev,
  next,
  el,
  w,
  h,
  f,
  ctx = window.document.querySelector("#stage canvas").getContext("2d"),
  sample = null,
) {
  const canvas = ctx.canvas;
  const fx = next.fx,
    p = f * f * (3 - 2 * f),
    q = 1 - p;
  const [style, dir] = fx.split(" ");
  const dx = dir === "left" ? -w : dir === "right" ? w : 0,
    dy = dir === "up" ? -h : dir === "down" ? h : 0;
  const old = sample || sync(prev, Math.max(0, duration(prev) - 0.045), false);
  ctx.save();
  if (newCuts.includes(fx)) {
    ctx.restore();
    rapidCut(ctx, fx, p, prev, old, next, el);
    return;
  }
  if (style === "Push") ctx.translate(dx * p, dy * p);
  paint(prev, old, w, h, 0, ctx);
  ctx.restore();
  ctx.save();
  if (style === "Slide" || style === "Push") ctx.translate(-dx * q, -dy * q);
  else if (reveals.includes(fx)) {
    ctx.beginPath();
    const R = Math.hypot(w, h);
    switch (fx) {
      case "Clock":
      case "Pinwheel": {
        const count = fx === "Clock" ? 1 : 6;
        for (let i = 0; i < count; i++) {
          const angle = (i * 2 * Math.PI) / count - Math.PI / 2;
          ctx.moveTo(w / 2, h / 2);
          ctx.arc(w / 2, h / 2, R, angle, angle + (Math.PI * 2 * p) / count);
          ctx.closePath();
        }
        break;
      }
      case "Curtains":
        ctx.rect((w * q) / 2, 0, w * p, h);
        break;
      case "Cinema bars":
        ctx.rect(0, (h * q) / 2, w, h * p);
        break;
      case "Iris square":
        ctx.rect((w * q) / 2, (h * q) / 2, w * p, h * p);
        break;
      case "Diagonal":
        ctx.moveTo(0, 0);
        ctx.lineTo(2 * w * p, 0);
        ctx.lineTo(0, 2 * h * p);
        ctx.closePath();
        break;
      case "Shutters":
      case "Venetian":
      case "Steps":
        for (let i = 0; i < 12; i++) {
          const amount = fx === "Steps" ? clamp(p * 2 - i / 12, 0, 1) : p;
          ctx.rect(
            fx === "Shutters" && i % 2 ? w * q : 0,
            (i * h) / 12,
            w * amount,
            h / 12 + 0.5,
          );
        }
        break;
      case "Checker":
      case "Mosaic":
        for (let i = 0; i < 12; i++)
          for (let j = 0; j < 8; j++) {
            const lag =
              fx === "Checker"
                ? ((i + j) % 2) * 0.45
                : ((i * 37 + j * 17) % 41) / 65;
            const r = clamp((p - lag) / (1 - lag), 0, 1);
            if (r)
              ctx.rect(
                ((i + 0.5 - r / 2) * w) / 12,
                ((j + 0.5 - r / 2) * h) / 8,
                (r * w) / 12 + 0.5,
                (r * h) / 8 + 0.5,
              );
          }
        break;
      case "Wave wipe":
        ctx.moveTo(0, 0);
        for (let i = 0; i <= 80; i++)
          ctx.lineTo(
            w * (p + 0.1 * Math.sin(i * 0.19 + p * 7) * Math.sin(p * Math.PI)),
            (h * i) / 80,
          );
        ctx.lineTo(0, h);
        ctx.closePath();
        break;
    }
    ctx.clip();
  } else if (style === "Wipe" || ["Circle", "Diamond", "Blinds"].includes(fx)) {
    ctx.beginPath();
    if (style === "Wipe")
      ctx.rect(
        dx < 0 ? w * q : 0,
        dy < 0 ? h * q : 0,
        dx ? w * p : w,
        dy ? h * p : h,
      );
    if (fx === "Circle")
      ctx.arc(w / 2, h / 2, (Math.hypot(w, h) * p) / 2, 0, Math.PI * 2);
    if (fx === "Diamond") {
      ctx.moveTo(w / 2, h / 2 - h * p);
      ctx.lineTo(w / 2 + w * p, h / 2);
      ctx.lineTo(w / 2, h / 2 + h * p);
      ctx.lineTo(w / 2 - w * p, h / 2);
      ctx.closePath();
    }
    if (fx === "Blinds")
      for (let i = 0; i < 12; i++) ctx.rect((i * w) / 12, 0, (w * p) / 12, h);
    ctx.clip();
  } else if (style === "Fade") {
    ctx.fillStyle = dir;
    ctx.globalAlpha = 1 - Math.abs(2 * p - 1);
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = Math.max(0, 2 * p - 1);
  } else {
    ctx.globalAlpha = p;
    ctx.translate(w / 2, h / 2);
    if (fx === "Spin") ctx.rotate(q * Math.PI * 2);
    if (fx === "Shake")
      ctx.translate(
        w * q * 0.08 * Math.sin(50 * f),
        h * q * 0.06 * Math.cos(39 * f),
      );
    let z =
      fx === "Zoom in" ? 1 + q : fx === "Zoom out" || fx === "Spin" ? p : 1;
    ctx.scale(z, z);
    ctx.translate(-w / 2, -h / 2);
  }
  paint(next, el, w, h, fx === "Blur" ? q * 25 : 0, ctx);
  ctx.restore();
  ctx.save();
  const peak = Math.sin(Math.PI * p);
  if (fx === "Flash" || fx === "Light leak") {
    ctx.globalAlpha = peak;
    ctx.fillStyle = "white";
    if (fx === "Light leak") {
      const g = ctx.createRadialGradient(
        w * p,
        h * 0.4,
        0,
        w * p,
        h * 0.4,
        w * 0.8,
      );
      g.addColorStop(0, "#ffefad");
      g.addColorStop(0.5, "#f8622d99");
      g.addColorStop(1, "transparent");
      ctx.fillStyle = g;
    }
    ctx.fillRect(0, 0, w, h);
  }
  if (fx === "Glitch")
    for (let i = 0; i < 18; i++) {
      const y = (i * h) / 18;
      ctx.drawImage(
        canvas,
        0,
        y,
        w,
        h / 18,
        w * 0.09 * peak * Math.sin(i * 17 + f * 45),
        y,
        w,
        h / 18,
      );
    }
  if (fx === "Pixelate") {
    const block = 1 + peak * 55;
    const buf = document.createElement("canvas");
    buf.width = Math.ceil(w / block);
    buf.height = Math.ceil(h / block);
    buf.getContext("2d").drawImage(canvas, 0, 0, buf.width, buf.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, 0, 0, w, h);
  }
  ctx.restore();
}
function draw() {
  previewRects.clear();
  const w = canvas.width,
    h = canvas.height;
  ctx.fillStyle = "#070709";
  ctx.fillRect(0, 0, w, h);
  let t = Math.min(time, Math.max(0, total() - 0.00001)),
    i = 0;
  while (i < clips.length - 1 && t >= duration(clips[i]))
    t -= duration(clips[i++]);
  const c = clips[i],
    live = new Set();
  if (c) {
    live.add(c.id);
    const el = sync(c, t, playing),
      length = Math.min(c.length, duration(c));
    if (i > 0 && c.fx !== "Cut" && t < length)
      transition(clips[i - 1], c, el, w, h, t / length);
    else paint(c, el, w, h);
    if (clips[i + 1] && duration(c) - t < 2) sync(clips[i + 1], 0, false);
  }
  if (c && c.effect && c.effect !== "None")
    applyFX(ctx, c.effect, t, c.power ?? 65);
  for (const l of [
    ...layers.filter((x) => x.overlay),
    ...layers.filter((x) => !x.overlay),
  ]) {
    if (l.caption && !showCaptions && !modal.open) continue;
    const local = time - l.start;
    if (local < 0 && local > -2 && (l.kind === "audio" || l.kind === "video"))
      sync(l, 0, false);
    if (local < 0 || local >= duration(l)) continue;
    if (l.kind === "audio") {
      live.add(l.id);
      sync(l, local, playing);
      continue;
    }
    if (l.overlay) {
      live.add(l.id);
      paint(l, sync(l, local, playing), w, h);
    } else renderTitle(l, local, w, h);
  }
  for (const [id, p] of players)
    if (!live.has(id)) {p.el.pause();p.sound?.pause()}
  updateFrame();
  window.mobileClock?.();
  $("clock").textContent = stamp(time) + " / " + stamp(total());
  $("needle").style.left = time * +$("zoom").value + "px";
  if (playing) {
    const sc = $("scroll"),
      pos = time * +$("zoom").value;
    if (pos > sc.scrollLeft + sc.clientWidth - 30 || pos < sc.scrollLeft)
      sc.scrollLeft = pos - 50;
    $("progress").value = time / (total()+3);
  }
}
function pause() {
  const wasPlaying=playing;
  previewEnd = Infinity;
  playing = false;
  $("play").textContent = "▶︎";
  $("play").classList.remove("isPlaying");
  for (const p of players.values()) {p.el.pause();p.sound?.pause()}
  cancelAnimationFrame(last);
  if(wasPlaying && !recorder) draw();
}
function setupAudio() {
  if (audio) return;
  audio = new AudioContext();
  mix = audio.createMediaStreamDestination();
  monitorBus = audio.createAnalyser();
  monitorBus.fftSize = 1024;
  monitorBus.connect(audio.destination);
  monitorBus.connect(mix);
  // Keep timestamps advancing even before the first audible source starts.
  const silence = audio.createConstantSource();
  silence.offset.value = 0;
  silence.connect(mix);
  silence.start();
}
async function play() {
  stopSolo();
  if (!total()) return say("Import media to begin");
  if (playing) return pause();
  if (time >= total() - 0.001) time = 0;
  for (const p of players.values()) p.failed = false;
  setupAudio();
  if (audio.state !== "running") await audio.resume();
  playing = true;
  $("play").textContent = "Ⅱ";
  $("play").classList.add("isPlaying");
  const origin = performance.now() - time * 1000;
  function tick() {
    time = Math.min(total(), previewEnd, (performance.now() - origin) / 1000);
    draw();
    if (time >= Math.min(total(), previewEnd)) {
      pause();
      if (recorder?.state === "recording") gmxEnd.playLive();
    } else last = requestAnimationFrame(tick);
  }
  tick();
}
$("play").onclick = play;
$("home").onclick = () => {
  pause();
  time = 0;
  draw();
};
$("full").onclick = () => canvas.requestFullscreen();
function timeline() {
  const px = +$("zoom").value,
    span = Math.max(total(), ...layers.map((l) => l.start + duration(l)), 1);
  $("tracks").style.width = span * px + 70 + "px";
  const ruler = $("ruler");
  ruler.replaceChildren();
  const step = Math.max(1, Math.ceil(65 / px), Math.ceil(span / 500));
  for (let i = 0; i <= span; i += step) {
    const mark = document.createElement("span");
    mark.textContent = "┊ " + stamp(i).slice(0, -3);
    mark.style.left = i * px + "px";
    ruler.append(mark);
  }
  for (const track of ["video", "caption", "text", "audio"])
    $(track + "Track").replaceChildren();
  const rows = { textTrack: [], audioTrack: [], captionTrack: [] };

  for (const c of [
    ...clips,
    ...[...layers].sort((a, b) => a.start - b.start),
  ]) {
    const visual = clips.includes(c),
      at = visual ? start(c) : c.start;
    const a = assets.get(c.asset);
    const label =
      (visual && c.fx !== "Cut" ? "◇ " + c.fx + "  " : "") +
      (c.muted ? "[Muted] " : "") +
      (a?.file.name || c.text) +
      "  " +
      duration(c).toFixed(1) +
      "s";
    const b = button(label, (e) => {
      e.stopPropagation();
      pause();
      selected = c;
      time = Math.min(total(), at + (c.kind === "text" ? 0.25 : 0));
      refresh();
    });
    if (c.keys?.length)
      for (const key of c.keys) {
        const dot = document.createElement("i");
        dot.className = "keyDot";
        dot.style.left = key.p * 100 + "%";
        b.append(dot);
      }
    if (visual) enableReorder(b, c);
    b.title = label;
    b.className = "block" + (selected === c ? " selected" : "");
    b.style.left = at * px + "px";
    b.style.width = Math.max(2, duration(c) * px - 2) + "px";
    if (duration(c) * px < 42) {
      b.style.padding = "0";
      b.style.fontSize = "0";
      b.style.minWidth = "2px";
    }
    if (visual)
      b.style.backgroundImage =
        "linear-gradient(#06252cac,#06252cee),url(" + a.thumb + ")";
    if (!visual) {
      const key = lTrack(c),
        ends = rows[key];
      let row = ends.findIndex((end) => end <= at + 0.00001);
      if (row < 0) row = ends.length;
      ends[row] = at + duration(c);

      b.style.height = "32px";
      b.style.top = row * 34 + "px";
      if (c.overlay) b.style.backgroundColor = "#834560";
      b.onpointerdown = (e) => {
        if (e.button !== 0) return;
        b.setPointerCapture(e.pointerId);
        pause();
        let moved = false;
        b.onpointermove = (ev) => {
          const delta = ev.clientX - e.clientX;
          if (!moved && Math.abs(delta) < 4) return;
          if (!moved) {
            checkpoint();
            moved = true;
            selected = c;
          }
          c.start = clamp(
            snapTime(at + delta / px, px, c),
            0,
            Math.max(total(), at),
          );
          time = Math.min(total(), c.start + 0.1);
          b.style.left = c.start * px + "px";
          draw();
        };
        b.onlostpointercapture = () => {
          b.onpointermove = null;
          if (moved) refresh();
        };
      };
    }
    $(visual ? "videoTrack" : lTrack(c)).append(b);
    if (a?.peaks) drawWave(b, c, a, px);
    if (c.kind === "image" || c.kind === "video" || c.kind === "audio")
      addHandles(b, c, px);
    if (c === selected && !visual)
      $(lTrack(c)).scrollTop = parseFloat(b.style.top);
  }
  showMarkers(px);
  laneControls(rows);
  $("match").disabled = clips.at(-1)?.kind !== "image" || !audioEnd();
  updateMute();
  $("empty").hidden = !!clips.length || layers.some(l=>l.kind==="text" || l.overlay);
  $("empty").textContent = total()
    ? "Audio only · Add visuals"
    : "＋ Add your first clip";
}
$("zoom").oninput = () => {
  timeline();
  draw();
};
$("tracks").onpointerdown = (e) => {
  if (e.target.closest("button")) return;
  pause();
  const track = $("tracks");
  track.setPointerCapture(e.pointerId);
  const seek = (e) => {
    time = clamp(
      (e.clientX - track.getBoundingClientRect().left) / +$("zoom").value,
      0,
      total(),
    );
    draw();
  };
  track.onpointermove = seek;
  track.onlostpointercapture = () => (track.onpointermove = null);
  seek(e);
};
function inspect() {
  const panel = $("props"),
    c = selected;
  if (panel.dataset.selection !== c?.id) panel.scrollTop = 0;
  panel.dataset.selection = c?.id;
  panel.replaceChildren();
  if (!c) {
    panel.innerHTML =
      "<h3>Start an edit</h3><p>Import a clip or try the sample. Select a timeline item to trim it, change its look or adjust its sound.</p>";
    return;
  }
  defaults(c);
  const h = document.createElement("h3");
  h.textContent = assets.get(c.asset)?.file.name || "Text overlay";
  panel.append(h);
  if(c.kind==="video" && assets.get(c.asset)?.soundLabel){
    const details=document.createElement("small");
    details.textContent=assets.get(c.asset).soundLabel;
    panel.append(details);
  }
  if (c.sketch) panel.append(button("</> Edit code", () => openStudio(c)));
  const divider = () => panel.append(document.createElement("hr"));
  function field(key, name, type, min, max, step = 0.01) {
    const label = document.createElement("label");
    label.textContent = name;
    const list = Array.isArray(type);
    const input = document.createElement(list ? "select" : "input");
    if (list) type.forEach((v) => input.add(new Option(v, v)));
    else {
      input.type = type;
      if (type === "number" || type === "range") {
        input.min = min;
        input.max = max;
        input.step = step;
      }
    }
    input.value =
      typeof c[key] === "number" ? Number(c[key].toFixed(4)) : c[key];
    let editing = false;
    input.oninput = () => {
      if (!editing) {
        checkpoint();
        editing = true;
      }
      if (input.type === "number" && input.value === "") return;
      let v = typeof c[key] === "number" ? Number(input.value) : input.value;
      if (!list && typeof v === "number") v = clamp(v, min, max);
      if (key === "in") v = Math.min(v, c.out - 0.01);
      if (key === "out") v = Math.max(v, c.in + 0.01);
      if (c.kind === "image" && key === "out") {
        c.sized = true;
        shiftFollowing(c, v - c.out);
      }
      if (c.keys?.length && ["x", "y", "scale"].includes(key)) {
        const { x, y, scale } = poseAt(c, clipFraction(c));
        Object.assign(c, { x, y, scale });
        c[key] = v;
        savePose(c);
      }
      c[key] = v;
      if (key === "volume" && v > 0) c.muted = false;
      if (c.caption) updateLines();
      time = Math.min(total(), time);
      if (key === "start") time = Math.min(total(), v);
      timeline();
      draw();
    };
    input.onchange = () => {
      editing = false;
      input.value = c[key];
    };
    label.append(input);
    panel.append(label);
  }
  const num = (k, n, a, b, s) => field(k, n, "number", a, b, s);
  const slider = (k, n, a, b) => field(k, n, "range", a, b, 1);
  if (c.start !== undefined) num("start", "Start (s)", 0, 86400);
  if (["video", "audio"].includes(c.kind)) {
    const len = assets.get(c.asset).el.duration;
    num("in", "In (s)", 0, len - 0.01);
    num("out", "Out (s)", 0.01, len);
    num("speed", "Speed ×", 0.25, 4, 0.05);
    const rates = document.createElement("div");
    rates.className = "rates";
    for (const speed of [0.5, 1, 1.5, 2, 3])
      rates.append(
        button(speed + "×", () => {
          checkpoint();
          c.speed = speed;
          refresh();
        }),
      );
    panel.append(rates);
    slider("volume", "Volume %", 0, 400);
    const vol=panel.lastElementChild, range=vol.querySelector("input");
    const readout=document.createElement("span");
    vol.firstChild.textContent="Volume ";
    vol.insertBefore(readout,range);
    const readVolume=()=>readout.textContent=range.value+"%";
    range.addEventListener("input",readVolume); readVolume();
    panel.insertBefore(vol,h.nextSibling);
    if(c.kind==="video") panel.insertBefore(button("Extract audio",()=>selectedSound(false)),vol.nextSibling);
    else panel.insertBefore(button("Save WAV",()=>selectedSound(true)),vol.nextSibling);
    field("duck", "Duck on captions", ["Off", "On"]);
    num("fadeIn", "Fade in (s)", 0, 60, 0.1);
    num("fadeOut", "Fade out (s)", 0, 60, 0.1);
    panel.append(button(c.muted ? "Unmute" : "Mute", toggleMute));
  } else num("out", "Duration (s)", 0.05, 86400);
  if (c.kind === "image" && clips.at(-1) === c && audioEnd())
    panel.append(button("Match audio", matchAudio));
  if (c.kind === "text") {
    field("text", c.caption ? "Caption" : "Text", "text");
    const editor=panel.lastElementChild;
    editor.className="typeHere";
    const entry=editor.querySelector("input");
    entry.placeholder="Type here";
    entry.onkeydown=e=>{if(e.key==="Enter")entry.blur()};
    panel.insertBefore(editor,h.nextSibling);
    field("style", "Style", Object.keys(styles));
    field("font", "Font", typefaces);
    field("color", "Color", "color");
    slider("size", "Size", 2, 35);
    slider("x", "Horizontal", 0, 100);
    slider("y", "Vertical", 0, 100);
    field("animation", "Animation", textAnimations);
    field("background", "Backdrop", ["Off", "On"]);
  }
  if (clips.includes(c) || c.overlay) {
    divider();
    if (!c.overlay) {
      panel.append(sectionName("Video effects"));
      field("effect", "Effect", videoEffects);
      slider("power", "Intensity", 0, 100);
    }
    field("filter", "Filter", Object.keys(filters));
    panel.append(sectionName("Layer & background"));
    field("matte", "Background", [
      "Off",
      "Green screen",
      "Blue screen",
      "AI cutout",
      "AI blur",
    ]);
    slider("tolerance", "Key strength", 1, 95);
    field("mask", "Shape", ["Rectangle", "Circle", "Oval"]);
    field("flip", "Flip", ["Off", "Horizontal", "Vertical"]);
    if (c.overlay) {
      field("blend", "Blend", [
        "source-over",
        "screen",
        "multiply",
        "overlay",
        "lighten",
        "difference",
      ]);
      panel.append(
        button("Bring to front", () => stack(c, true)),
        button("Send back", () => stack(c, false)),
      );
    }
    field("ease", "Motion curve", ["Linear", "Smooth", "Ease in", "Ease out"]);
    panel.append(sectionName("Animation"));
    field("enter", "Animate in", motions);
    field("exit", "Animate out", motions);
    field("loop", "Loop", loops);
    num("motionTime", "Length (s)", 0.05, 15, 0.1);
    slider("opacity", "Opacity", 0, 100);
    keyControls(c, panel);
    if (!c.keys?.length)
      panel.append(
        button("◇ Save end position", () => {
          checkpoint();
          c.endPose = { x: c.x, y: c.y, scale: c.scale };
          refresh();
          say("End saved. Set the starting position now.");
        }),
      );
    if (c.endPose)
      panel.append(
        button("Clear end", () => {
          checkpoint();
          delete c.endPose;
          refresh();
        }),
      );

    if (clips.indexOf(c) > 0) {
      field("fx", "Entrance", effects);
      num("length", "Effect (s)", 0.05, 10, 0.05);
    }
    panel.append(sectionName("Transform"));
    field("fit", "Frame", ["Contain", "Cover"]);
    slider("scale", "Zoom", 5, 800);
    slider("x", "Horizontal", -100, 100);
    slider("y", "Vertical", -100, 100);
    field("rotation", "Rotate", [0, 90, 180, 270]);
    divider();
    panel.append(sectionName("Color"));
    slider("brightness", "Brightness", 0, 200);
    slider("contrast", "Contrast", 0, 200);
    slider("saturation", "Saturation", 0, 250);
    slider("hue", "Hue", -180, 180);
    slider("blur", "Blur", 0, 25);
  }
  if (layers.some((l) => !l.caption)) {
    divider();
    panel.append("Overlay list");
    for (const l of layers.filter((l) => !l.caption)) {
      const b = button(
        (l.text || assets.get(l.asset)?.file.name || "Title") +
          " · " +
          stamp(l.start),
        () => {
          pause();
          selected = l;
          time = Math.min(total(), l.start);
          refresh();
        },
      );
      b.style.cssText =
        "display:block;margin-top:7px;width:100%;overflow:hidden";
      panel.append(b);
    }
  }
}
function refresh() {
  time = clamp(time, 0, total());
  timeline();
  inspect();
  updateLines();
  draw();
}
$("split").onclick = () => {
  if (splitLayer()) return;
  const c = clips.find(
    (c) => time > start(c) + 0.05 && time < start(c) + duration(c) - 0.05,
  );
  if (!c) return say("Move the playhead inside a clip");
  checkpoint();
  const cut = (time - start(c)) * c.speed;
  selected = { ...c, id: uid(), fx: "Cut" };
  if (c.kind === "image") selected.out -= cut;
  else selected.in += cut;
  c.out = c.in + cut;
  clips.splice(clips.indexOf(c) + 1, 0, selected);
  refresh();
};
function edit(action) {
  if (!selected) return;
  const list = clips.includes(selected) ? clips : layers,
    i = list.indexOf(selected);
  checkpoint();
  if (action === "remove") {
    list.splice(i, 1);
    selected = list[i] || list[i - 1] || clips[0] || layers[0];
  } else if (action === "copy") {
    selected = { ...selected, id: uid() };
    if (list === layers) selected.start += duration(selected);
    list.splice(i + 1, 0, selected);
  } else {
    const dir = action === "left" ? -1 : 1;
    if (list === layers)
      selected.start = Math.max(0, selected.start + dir * 0.1);
    else if (list[i + dir]) [list[i], list[i + dir]] = [list[i + dir], list[i]];
  }
  if (selected) time = selected.start ?? start(selected);
  refresh();
}
for (const id of ["remove", "copy", "left", "right"])
  $(id).onclick = () => edit(id);
window.onkeydown = (e) => {
  if (
    modal.open ||
    $("codeStudio").open ||
    e.target.matches("input,select,textarea")
  )
    return;
  const key = e.key.toLowerCase();
  if (!e.ctrlKey && !e.altKey && (key === "arrowup" || key === "arrowdown")) {
    e.preventDefault();
    return jumpEdit(key === "arrowdown" ? 1 : -1);
  }
  if (key === "m" && !e.ctrlKey) return toggleMarker();
  if (key === "[" || key === "]") return jumpMarker(key === "]");
  if (key === "f" && !e.ctrlKey) {
    fitSequence();
    return;
  }
  if (e.ctrlKey && ["s", "z", "y"].includes(key)) {
    e.preventDefault();
    $({ s: "save", z: "undo", y: "redo" }[key]).click();
  } else if (key === " ") {
    e.preventDefault();
    play();
  } else if (key === "delete") edit("remove");
  else if (key === "s") $("split").click();
  else if (key === "arrowleft" || key === "arrowright") {
    pause();
    time = clamp(time + (key === "arrowright" ? 1 : -1) / 30, 0, total());
    draw();
  }
};
// A session tag separates browser tabs and restarts. The serial also covers
// consecutive downloads within the same clock tick.
const exportSession = crypto.randomUUID().slice(0, 8);
let exportNumber = 0;
function exportFilename(ext, label = "") {
  const now = new Date();
  const pad = n => String(n).padStart(2, "0");
  const date = [now.getFullYear(), pad(now.getMonth()+1), pad(now.getDate())].join("-");
  const clock = [now.getHours(), now.getMinutes(), now.getSeconds()].map(pad).join("");
  const clean = (value, limit) => Array.from(value.normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}_-]+/gu, "-")).slice(0, limit).join("")
    .replace(/^[-_]+|[-_]+$/g, "");
  const project = clean($("name").value, 42) || "Project";
  const serial = String(++exportNumber).padStart(3, "0");
  return ["GMXStudio", project, clean(label, 20), date, clock, serial, exportSession]
    .filter(Boolean).join("_") + "." + ext;
}
function download(blob, ext, label = "") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = exportFilename(ext, label);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
// Portable bundle: little-endian header length, JSON, then unmodified source files.
$("save").onclick = () => {
  if (mic) return say("Stop recording first");
  if (loading) return say("Wait for import to finish");
  const files = [...assets.values()];
  const header = new TextEncoder().encode(
    JSON.stringify({
      version: 1,
      name: $("name").value,
      ...JSON.parse(snapshot()),
      files: files.map(({ id, file }) => ({
        id,
        name: file.name,
        type: file.type,
        size: file.size,
      })),
    }),
  );
  const prefix = new DataView(new ArrayBuffer(4));
  prefix.setUint32(0, header.length, true);
  download(new Blob([prefix, header, ...files.map((a) => a.file)]), "gmx");
};
$("open").onclick = () => {
  if (!loading && !mic) $("project").click();
};
$("project").onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f || loading) return;
  if (assets.size && !confirm("Replace this edit? Save first to keep changes."))
    return;
  pause();
  loading = true;
  const pending = [];
  try {
    const n = new DataView(await f.slice(0, 4).arrayBuffer()).getUint32(
      0,
      true,
    );
    if (n > 16000000) throw Error();
    const data = JSON.parse(await f.slice(4, 4 + n).text());
    if (
      data.version !== 1 ||
      !["16:9", "9:16", "1:1", "4:5"].includes(data.ratio)
    )
      throw Error();
    let pos = 4 + n;
    for (const m of data.files) {
      if (!Number.isSafeInteger(m.size) || m.size <= 0 || pos + m.size > f.size)
        throw Error();
      pending.push(
        await readAsset(
          new File([f.slice(pos, pos + m.size)], m.name, { type: m.type }),
          m.id,
        ),
      );
      pos += m.size;
    }
    for (const c of [...data.clips, ...data.layers]) {
      if (
        !Number.isFinite(duration(c)) ||
        duration(c) <= 0 ||
        c.speed < 0.25 ||
        c.speed > 4 ||
        c.in < 0 ||
        (c.kind !== "text" &&
          !pending.some((a) => a.id === c.asset && a.kind === c.kind))
      )
        throw Error();
    }
    for (const a of assets.values()) {URL.revokeObjectURL(a.url);if(a.soundURL)URL.revokeObjectURL(a.soundURL)}
    assets.clear();
    players.clear();
    past = [];
    future = [];
    time = 0;
    $("assets").replaceChildren();
    pending.forEach(showAsset);
    $("name").value = data.name;
    draftID = uid();
    restore(data);
  } catch {
    say("Unable to read this GMX project");
  } finally {
    loading = false;
  }
};
const formats = [
  ["MP4", "video/mp4;codecs=avc1.42E033,mp4a.40.2"],
  ["MP4", "video/mp4;codecs=avc1.640033,mp4a.40.2"],
  ["WebM", "video/webm;codecs=vp9,opus"],
  ["WebM", "video/webm;codecs=vp8,opus"],
];
for (const [label, mime] of formats) {
  if (
    window.MediaRecorder &&
    MediaRecorder.isTypeSupported(mime) &&
    ![...$("format").options].some((o) => o.text === label)
  )
    $("format").add(new Option(label, mime));
}
$("export").onclick = () => {
  if (mic) return say("Stop recording first");
  if (loading) return say("Wait for import to finish");
  if (!clips.length && !layers.some(l=>l.kind==="text")) return say("Add video, text or an image first");
  if (!$("format").length) return say("Please open in a recent Edge or Chrome");
  pause();
  $("progress").value = 0;
  modal.showModal();
  exportHint();
};
let aborted = false;
function finish() {
  gmxEnd.reset();
  pause();
  // Release element sources when closing the render session.
  for (const [id, p] of players)
    if (p.node) {
      p.node.disconnect();
      p.gain.disconnect();
      if(p.sound){p.sound.onloadedmetadata=null;p.sound.removeAttribute("src");p.sound.load()}
      p.el.onloadeddata = p.el.onseeked = null;
      p.el.removeAttribute("src");
      p.el.load();
      players.delete(id);
    }
  recorder = null;
  $("engine14").disabled=false; $("preset14").disabled=false;
  modal.close();
  resize();
  draw();
  $("render").disabled = $("format").disabled = $("res").disabled = false;
}
$("cancel").onclick = () => {
  aborted = true;
  $("renderState").textContent="Cancelling…";
  if (recorder?.state === "recording") recorder.stop();
  else if (!$("format").disabled) modal.close();
};
modal.oncancel = (e) => {
  e.preventDefault();
  $("cancel").click();
};
$("render").onclick = async () => {
  aborted = false;
  $("render").disabled = $("format").disabled = $("res").disabled = true;
  try {
    $("engine14").disabled=$("preset14").disabled=true;
    if(phoneMode()){setupAudio();audio.resume().catch(()=>{})}
    await fontReady;
    if ($("engine14").value==="auto") {
      const before=time;
      let done=false,reason="";
      try {await fastExport();done=true}
      catch(e){reason=e.message;console.warn("Fast export:",e)}
      finally {time=before}
      if(done||aborted){finish();return}
      if($("format").selectedOptions[0]?.dataset.offline || !window.MediaRecorder || !MediaRecorder.isTypeSupported($("format").value)){
        finish();say(reason+" Try WebM.");return;
      }
      $("renderState").textContent=reason+" Using real-time export. Keep this tab visible.";
      $("progress").value=0;
    }
    setupAudio();
    await audio.resume();
    if ([...clips, ...layers].some((c) => c.matte?.startsWith("AI"))) {
      try {
        if (maskFault) throw Error();
        await prepareMasks();
      } catch {
        finish();
        say("Portrait AI unavailable. Set Background to Off before exporting.");
        return;
      }
    }
    time = 0;
    resize(+$("res").value);
    draw();
    const first = [
      clips[0],
      ...layers.filter(
        (l) => (l.kind === "audio" || l.kind === "video") && !l.start,
      ),
    ];
    for (const c of first.filter(Boolean)) {
      const el = sync(c, 0, false);
      if (c.kind !== "image") {
        if (el.readyState < 2) await mediaReady(el, "loadeddata");
        if (el.seeking) await ready(el, "seeked");
        const sound=players.get(c.id)?.sound;
        if(sound){
          if(sound.readyState<2)await ready(sound,"loadeddata");
          sync(c,0,false);
          if(sound.seeking)await ready(sound,"seeked");
        }
      }
    }
    if (aborted) return finish();
    draw();
    await gmxEnd.prepare();
    if(aborted)return finish();
    const stream = canvas.captureStream(exportFPS());
    stream.addTrack(mix.stream.getAudioTracks()[0]);
    const parts = [],
      mimeType = $("format").value;
    recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: exportBitrate(),
    });
    recorder.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data);
    };
    recorder.onerror = () => {
      aborted = true;
      say("Encoding failed. Try WebM at 720p.");
    };
    recorder.onstop = () => {
      stream.getVideoTracks()[0].stop();
      if (!aborted && parts.length)
        download(
          new Blob(parts, { type: mimeType }),
          mimeType.includes("mp4") ? "mp4" : "webm",
        );
      finish();
    };
    recorder.start(1000);
    await play();
  } catch {
    finish();
    say("Cannot export with these settings. Try WebM at 720p.");
  }
};
// Two original illustrated landscapes for testing without media files.
$("demo").onclick = async () => {
  if (loading) return;
  const files = [];
  for (let j = 0; j < 2; j++) {
    const art = document.createElement("canvas");
    art.width = 1920;
    art.height = 1080;
    const g = art.getContext("2d"),
      sky = g.createLinearGradient(0, 0, 0, 900);
    sky.addColorStop(0, j ? "#141248" : "#743b9c");
    sky.addColorStop(0.65, j ? "#507fbb" : "#ff8764");
    sky.addColorStop(1, j ? "#96efdb" : "#ffdb92");
    g.fillStyle = sky;
    g.fillRect(0, 0, 1920, 1080);
    g.fillStyle = j ? "#bdf8ec" : "#ffe99b";
    g.beginPath();
    g.arc(j ? 685 : 1270, 420, 202, 0, 7);
    g.fill();
    for (let i = 1; i < 180; i++)
      g.fillRect((i * 347) % 1920, (i * i * 113) % 520, 3, 3);
    for (let k = 0; k < 6; k++) {
      g.fillStyle = (
        j
          ? ["#517bb7", "#375590", "#2b3e72", "#213063", "#131e42", "#0e112d"]
          : ["#d27283", "#a44e76", "#793765", "#512b57", "#322143", "#201532"]
      )[k];
      g.beginPath();
      g.moveTo(0, 1080);
      for (let x = 0; x <= 1920; x += 12) {
        const t = x / 180 + 5 * k + j * 8;
        g.lineTo(
          x,
          520 +
            k * 105 +
            100 * Math.sin(t) +
            45 * Math.cos(t * 2.7) +
            14 * Math.sin(t * 10) +
            7 * Math.cos(43 * t),
        );
      }
      g.lineTo(1920, 1080);
      g.fill();
    }
    files.push(
      new File(
        [await new Promise((r) => art.toBlob(r))],
        j ? "Moonrise.png" : "Sunset.png",
        { type: "image/png" },
      ),
    );
  }
  await ingest(files);
  if (!selected) return;
  selected.fx = "Circle";
  selected.length = 1;
  time = Math.max(0, start(selected) - 4);
  $("title").click();
  selected.text = "BEYOND THE RIDGE";
  selected.y = 48;
  selected.animation = "Rise";
  refresh();
};
