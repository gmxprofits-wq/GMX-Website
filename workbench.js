"use strict";
let markers = [];
const offsetOf = (c) => c.start ?? start(c);
function toggleMarker() {
  checkpoint();
  const found = markers.find((m) => Math.abs(m.t - time) < 0.06);
  if (found) markers = markers.filter((m) => m !== found);
  else markers.push({ t: time });
  timeline();
}
function jumpMarker(forward) {
  const points = markers
    .map((m) => m.t)
    .filter(
      (t) => t <= total() && (forward ? t > time + 0.01 : t < time - 0.01),
    );
  if (!points.length) return say("No more markers in that direction");
  pause();
  time = forward ? Math.min(...points) : Math.max(...points);
  reveal(time);
  draw();
}
function showMarkers(px) {
  for (const m of markers) {
    const b = button("", (e) => {
      e.stopPropagation();
      pause();
      time = Math.min(total(), m.t);
      draw();
    });
    b.className = "flag" + (m.beat ? " beat" : "");
    b.style.left = m.t * px + "px";
    b.title = (m.beat ? "Beat " : "Marker ") + stamp(m.t);
    $("ruler").append(b);
  }
}
function stack(c, front) {
  checkpoint();
  layers = layers.filter((l) => l !== c);
  front ? layers.push(c) : layers.unshift(c);
  refresh();
}
function layerFrom(a) {
  const anchor = time >= total() ? 0 : time;
  add(a);
  const c = clips.pop();
  Object.assign(c, { overlay: true, start: anchor, scale: 42, volume: 80 });
  layers.push(c);
  time = anchor;
  refresh();
  reveal(time);
}
function framePNG() {
  if (!clips.length) return say("Import a visual first");
  pause();
  draw();
  canvas.toBlob((blob) => {
    if (blob) download(blob, "png");
  });
}
async function freeze() {
  const c = clips.find(
    (k) => time >= start(k) && time < start(k) + duration(k),
  );
  if (c?.kind !== "video") throw Error("Place the playhead inside a video");
  const el = sync(c, time - start(c), false);
  if (el.readyState < 2) await ready(el, "loadeddata");
  if (el.seeking) await ready(el, "seeked");
  const frame = document.createElement("canvas");
  frame.width = el.videoWidth;
  frame.height = el.videoHeight;
  frame.getContext("2d").drawImage(el, 0, 0);
  const still = await readAsset(
    new File([await new Promise((r) => frame.toBlob(r))], "Freeze.png", {
      type: "image/png",
    }),
  );
  const index = clips.indexOf(c),
    pos = time - start(c);
  if (!clips.includes(c)) throw Error("Edit changed, try again");
  checkpoint();
  showAsset(still);
  shiftFollowing(c, 2);
  selected = {
    ...c,
    id: uid(),
    kind: "image",
    asset: still.id,
    in: 0,
    out: 2,
    speed: 1,
    fx: "Cut",
    sized: true,
  };
  const parts = [];
  if (pos > 0.01) parts.push({ ...c, out: c.in + pos * c.speed });
  parts.push(selected);
  if (duration(c) - pos > 0.01)
    parts.push({ ...c, id: uid(), fx: "Cut", in: c.in + pos * c.speed });
  clips.splice(index, 1, ...parts);
  for (const l of layers)
    if (l.sourceClip === c.id && l.start >= time) {
      l.start += 2;
      l.sourceClip = parts.at(-1).id;
    }
  refresh();
}
function requireVisual() {
  if (!["video", "image"].includes(selected?.kind))
    throw Error("Select a video or photo");
  return selected;
}
function matteOption(mode) {
  const c = requireVisual();
  checkpoint();
  c.matte = mode;
  refresh();
}
const aiRoot =
  "https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/";
let segmenter,
  segmentReady,
  pendingMask,
  maskFault = false;
const matteBuffers = new WeakMap();
async function prepareMasks() {
  if (segmentReady) return segmentReady;
  segmentReady = (async () => {
    if (!window.SelfieSegmentation)
      await new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = aiRoot + "selfie_segmentation.js";
        s.crossOrigin = "anonymous";
        s.onload = resolve;
        s.onerror = () => reject(Error("Could not load the portrait model"));
        document.head.append(s);
      });
    segmenter = new SelfieSegmentation({ locateFile: (file) => aiRoot + file });
    segmenter.setOptions({ modelSelection: 0, selfieMode: false });
    segmenter.onResults((res) => {
      if (!pendingMask) return;
      const m = pendingMask;
      m.mask
        .getContext("2d")
        .drawImage(res.segmentationMask, 0, 0, m.mask.width, m.mask.height);
      m.valid = true;
    });
    await segmenter.initialize();
  })();
  return segmentReady;
}
function maskFrame(c, el, W, H) {
  let box = matteBuffers.get(el);
  if (!box) {
    const create = (limit) => {
      const node = document.createElement("canvas"),
        s = Math.min(1, limit / Math.max(W, H));
      node.width = Math.max(1, Math.round(W * s));
      node.height = Math.max(1, Math.round(H * s));
      return node;
    };
    box = {
      frame: create(1280),
      mask: create(384),
      input: create(384),
      last: -1,
    };
    matteBuffers.set(el, box);
  }
  const { frame, mask, input } = box,
    g = frame.getContext("2d", { willReadFrequently: true }),
    w = frame.width,
    h = frame.height;
  g.clearRect(0, 0, w, h);
  g.drawImage(el, 0, 0, w, h);
  if (c.matte.startsWith("AI")) {
    if (maskFault) return el;
    const ts = el.currentTime || 0;
    if (!pendingMask && box.last !== ts) {
      box.last = ts;
      pendingMask = box;
      input.getContext("2d").drawImage(el, 0, 0, input.width, input.height);
      prepareMasks()
        .then(() => segmenter.send({ image: input }))
        .catch(() => {
          maskFault = true;
          if (recorder?.state === "recording") {
            aborted = true;
            recorder.stop();
          }
          say("Portrait AI unavailable. Try Green screen or reload to retry.");
        })
        .finally(() => {
          pendingMask = null;
          if (!playing && !maskFault) draw();
        });
    }
    if (!box.valid) return el;
    g.save();
    g.globalCompositeOperation = "destination-in";
    g.filter = "blur(2px)";
    g.drawImage(mask, 0, 0, w, h);
    g.restore();
    if (c.matte === "AI blur") {
      g.save();
      g.globalCompositeOperation = "destination-over";
      g.filter = "blur(16px)";
      g.drawImage(el, -24, -24, w + 48, h + 48);
      g.restore();
    }
  } else {
    const data = g.getImageData(0, 0, w, h),
      d = data.data,
      key = c.matte === "Blue screen" ? 2 : 1;
    for (let i = 0; i < d.length; i += 4) {
      const spill = d[i + key] - Math.max(d[i], d[i + 3 - key]);
      d[i + 3] *= clamp((105 - (c.tolerance ?? 40) - spill) / 32, 0, 1);
    }
    g.putImageData(data, 0, 0);
  }
  return frame;
}
const recipes = [
  ["Gaming montage", "Neon", "Glitch", "Prism", "Pulse", "Punch", "Word pop"],
  [
    "Quiet travel",
    "Cinema",
    "Dissolve",
    "Letterbox",
    "Push in",
    "Magazine",
    "Rise",
  ],
  [
    "Retro diary",
    "Memory",
    "Light leak",
    "Old film",
    "Float",
    "Retro",
    "Typewriter",
  ],
  [
    "Studio talk",
    "Original",
    "Wipe left",
    "None",
    "None",
    "Subtitle",
    "Karaoke",
  ],
  [
    "Night drive",
    "Midnight",
    "Zoom in",
    "Lens flare",
    "Pull out",
    "Scoreboard",
    "Slide",
  ],
  ["Dream sequence", "Pastel", "Circle", "Bokeh", "Drift", "Lavender", "Wave"],
];
function applyRecipe([label, filter, fx, effect, loop, style, animation]) {
  if (!clips.length) return say("Import your clips first");
  checkpoint();
  clips.forEach((c, i) =>
    Object.assign(c, {
      filter,
      fx: i ? fx : "Cut",
      effect,
      loop,
      power: 48,
      length: 0.45,
    }),
  );
  for (const l of cues()) Object.assign(l, { style, animation, font: "Arial" });
  time = 0;
  refresh();
  reveal(0);
  say(label + " applied · Ctrl+Z to undo");
}
async function runTask(fn) {
  if (loading || modal.open) return say("Please wait for the current task");
  pause();
  loading = true;
  $("feedback").textContent = "Working…";
  try {
    const msg = await fn();
    $("feedback").textContent = typeof msg === "string" ? msg : "Done";
  } catch (err) {
    $("feedback").textContent = err.message;
    say(err.message);
  } finally {
    loading = false;
  }
}
function startWorkbench() {
  $("bench").onclick = () => tab("bench");
  $("layouts").onclick = () => tab("layouts");
  $("recover").onclick = () => {
    tab("recover");
    listDrafts();
  };
  $("audioTools").onclick = () => {
    tab("bench");
    $("toolSearch").value = "";
    $("toolSearch").oninput();
  };
  $("videoLayer").onclick = () => {
    if (!clips.length) return say("Add a main video or image first");
    pick("video/*", async (file) => {
      const a = await readAsset(file);
      showAsset(a);
      layerFrom(a);
    });
  };
  $("mark").onclick = toggleMarker;
  for (const recipe of recipes)
    $("recipes").append(button(recipe[0], () => applyRecipe(recipe)));
  for (const [label, ratio] of [
    ["Shorts · 9:16", "9:16"],
    ["Landscape · 16:9", "16:9"],
    ["Square · 1:1", "1:1"],
    ["Portrait · 4:5", "4:5"],
  ]) {
    $("formats").append(
      button(label, () => {
        checkpoint();
        $("ratio").value = ratio;
        for (const c of clips) c.fit = "Cover";
        resize();
        refresh();
      }),
    );
  }
  const groups = {
    "Sound & rhythm": [
      ["Detect beats", detectBeats],
      ["Cut to beats", beatCuts],
      [
        "Clear beat marks",
        () => {
          checkpoint();
          markers = markers.filter((m) => !m.beat);
          timeline();
        },
      ],
      ["Show waveform", () => waveSelected()],
      ["AI denoise", () => cleanSpeech(true)],
      ["Voice cleanup", () => cleanSpeech(false)],
      ["Remove silence", cutSilence],
      ["Normalize volume", () => cleanSpeech(false, true)],
      ["Bass boost", () => cleanSpeech(false, false, true)],
      [
        "Audio ducking",
        () => {
          const c = requireSound();
          checkpoint();
          c.duck = c.duck === "On" ? "Off" : "On";
          refresh();
          return "Caption-based ducking " + c.duck;
        },
      ],
    ],
    "Portrait & color": [
      ["AI cutout", () => matteOption("AI cutout")],
      ["AI blur", () => matteOption("AI blur")],
      ["Green screen", () => matteOption("Green screen")],
      ["Blue screen", () => matteOption("Blue screen")],
      ["Reset backdrop", () => matteOption("Off")],
      [
        "Round mask",
        () => {
          const c = requireVisual();
          checkpoint();
          c.mask = c.mask === "Circle" ? "Rectangle" : "Circle";
          refresh();
        },
      ],
    ],
    "Edit & export": [
      ["Freeze frame", freeze],
      ["Save frame PNG", framePNG],
      ["Add marker", toggleMarker],
      [
        "Clear markers",
        () => {
          checkpoint();
          markers = [];
          timeline();
        },
      ],
      ["Previous mark", () => jumpMarker(false)],
      ["Next mark", () => jumpMarker(true)],
    ],
  };
  for (const [name, items] of Object.entries(groups)) {
    const div = document.createElement("div");
    div.className = "toolGroup";
    div.append(sectionName(name));
    for (const [label, action] of items)
      div.append(button(label, () => runTask(action)));
    $("utilityList").append(div);
  }
  $("toolSearch").oninput = () => {
    const term = $("toolSearch").value.toLowerCase().trim();
    for (const group of $("utilityList").children) {
      for (const b of group.querySelectorAll("button"))
        b.hidden = !b.textContent.toLowerCase().includes(term);
      group.hidden = !group.querySelector("button:not([hidden])");
    }
  };
  $("record").onclick = voiceOver;
  initRecovery();
}

// Store normalized keyframe positions so edits to duration retime the motion.
function clipFraction(c) {
  return clamp((time - offsetOf(c)) / duration(c), 0, 1);
}
function poseAt(c, frac) {
  const points = c.keys;
  if (!points?.length) return c;
  const right = points.findIndex((k) => k.p >= frac);
  if (right < 0) return points.at(-1);
  if (!right) return points[0];
  const a = points[right - 1],
    b = points[right],
    t = (frac - a.p) / (b.p - a.p);
  const p =
    c.ease === "Smooth"
      ? t * t * (3 - 2 * t)
      : c.ease === "Ease in"
        ? t * t
        : c.ease === "Ease out"
          ? 1 - (1 - t) ** 2
          : t;
  return {
    x: a.x + (b.x - a.x) * p,
    y: a.y + (b.y - a.y) * p,
    scale: a.scale + (b.scale - a.scale) * p,
  };
}
function savePose(c) {
  const p = clipFraction(c);
  const keys = (c.keys || []).filter(
    (k) => Math.abs(k.p - p) * duration(c) > 0.035,
  );
  keys.push({ p, x: c.x, y: c.y, scale: c.scale });
  c.keys = keys.sort((a, b) => a.p - b.p);
  delete c.endPose;
}
function keyControls(c, panel) {
  panel.append(
    button(c.keys?.length ? "◇ Add / update key" : "◇ Start keyframes", () => {
      if (time < offsetOf(c) || time > offsetOf(c) + duration(c))
        return say("Move the playhead inside this clip");
      checkpoint();
      savePose(c);
      refresh();
      say("Drag the picture at another time to create the next key");
    }),
  );
  if (c.keys?.length) {
    panel.append(
      button("Clear keys", () => {
        checkpoint();
        Object.assign(c, poseAt(c, clipFraction(c)));
        delete c.p;
        delete c.keys;
        refresh();
      }),
    );
    for (const key of c.keys) {
      panel.append(
        button("◆ " + stamp(key.p * duration(c)), () => {
          pause();
          time = offsetOf(c) + key.p * duration(c);
          reveal(time);
          refresh();
        }),
      );
    }
  }
}
function splitLayer() {
  const c = selected;
  if (
    !layers.includes(c) ||
    time <= c.start + 0.05 ||
    time >= c.start + duration(c) - 0.05
  )
    return false;
  checkpoint();
  const part = { ...c, id: uid(), start: time },
    d = (time - c.start) * c.speed;
  if (["image", "text"].includes(c.kind)) part.out -= d;
  else part.in += d;
  if (c.kind === "text") {
    delete c.timings;
    delete part.timings;
  }
  c.out = c.in + d;
  layers.splice(layers.indexOf(c) + 1, 0, part);
  selected = part;
  refresh();
  return true;
}

function enableReorder(b, c) {
  b.draggable = true;
  b.ondragstart = (e) => {
    if (e.target.closest(".grip")) return e.preventDefault();
    e.dataTransfer.setData("application/x-gmx-order", c.id);
    e.dataTransfer.effectAllowed = "move";
  };
  b.ondragover = (e) => {
    if (e.dataTransfer.types.includes("application/x-gmx-order")) {
      e.preventDefault();
      b.classList.add("dropTarget");
    }
  };
  b.ondragleave = () => b.classList.remove("dropTarget");
  b.ondrop = (e) => {
    const id = e.dataTransfer.getData("application/x-gmx-order");
    if (!id) return;
    e.stopPropagation();
    e.preventDefault();
    b.classList.remove("dropTarget");
    const from = clips.findIndex((x) => x.id === id),
      to = clips.indexOf(c);
    if (from < 0 || from === to) return;
    checkpoint();
    const oldStarts = new Map(clips.map((x) => [x.id, start(x)]));
    selected = clips.splice(from, 1)[0];
    clips.splice(to, 0, selected);
    for (const clip of clips) {
      const diff = start(clip) - oldStarts.get(clip.id);
      for (const cue of layers)
        if (cue.sourceClip === clip.id)
          cue.start = Math.max(0, cue.start + diff);
    }
    time = start(selected);
    refresh();
    reveal(time);
  };
}
$("scroll").addEventListener(
  "wheel",
  (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const z = $("zoom"),
      sc = $("scroll"),
      x = e.clientX - sc.getBoundingClientRect().left;
    const at = (sc.scrollLeft + x) / +z.value;
    z.value = clamp(+z.value * (e.deltaY > 0 ? 0.82 : 1.22), 0.1, 160);
    timeline();
    sc.scrollLeft = at * z.value - x;
    draw();
  },
  { passive: false },
);
