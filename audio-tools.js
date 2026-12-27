"use strict";
let waveQueue = Promise.resolve(),
  mic = null,
  rnModel;
function requireSound() {
  if (!["audio", "video"].includes(selected?.kind))
    throw Error("Select an audio or video clip first");
  return selected;
}
function queueWave(a) {
  if (a.kind === "image" || a.file.size > 64000000 || a.el.duration > 900)
    return;
  waveQueue = waveQueue.then(() => measureWave(a)).catch(() => {});
}
async function measureWave(a) {
  if (a.peaks) return;
  const b = await decode(a.file);
  const n = Math.min(30000, Math.ceil(b.duration * 55)),
    peaks = new Float32Array(n),
    ch = b.getChannelData(0);
  let max = 0.01;
  for (let i = 0; i < ch.length; i += 3) {
    const j = Math.floor((i * n) / ch.length);
    peaks[j] = Math.max(peaks[j], Math.abs(ch[i]));
    max = Math.max(max, peaks[j]);
  }
  for (let i = 0; i < n; i++) peaks[i] /= max;
  a.peaks = peaks;
  if (assets.has(a.id) && !playing) timeline();
}
async function waveSelected() {
  const c = requireSound();
  await measureWave(assets.get(c.asset));
  timeline();
  return "Waveform ready";
}
function drawWave(b, c, a, px) {
  const node = document.createElement("canvas"),
    samples = a.peaks;
  node.width = clamp(Math.ceil(duration(c) * px), 2, 4096);
  node.height = 22;
  const g = node.getContext("2d");
  g.fillStyle = c.muted
    ? "#a8a8b2"
    : c.kind === "audio"
      ? "#92baff"
      : "#6ee3d5";
  for (let i = 0; i < node.width; i++) {
    const idx = Math.floor(
        ((c.in + ((c.out - c.in) * i) / node.width) / a.el.duration) *
          samples.length,
      ),
      v = (samples[idx] || 0) * 10;
    g.fillRect(i, 11 - v, 1, 2 * v + 1);
  }
  node.className = "waveform";
  b.prepend(node);
}
async function rawSelection(c, rate = 24000) {
  const asset = assets.get(c.asset),
    buf = await decode(asset.file);
  const n = Math.max(1, Math.round((c.out - c.in) * rate));
  const off = new OfflineAudioContext(1, n, rate),
    src = off.createBufferSource();
  src.buffer = buf;
  src.connect(off.destination);
  src.start(0, c.in, c.out - c.in);
  return await off.startRendering();
}
function energy(buf, step) {
  const data = buf.getChannelData(0),
    size = Math.round(step * buf.sampleRate),
    result = [];
  for (let i = 0; i < data.length; i += size) {
    let s = 0;
    for (let j = i; j < Math.min(i + size, data.length); j++)
      s += data[j] * data[j];
    result.push(Math.sqrt(s / size));
  }
  return result;
}
async function detectBeats() {
  const c = requireSound(),
    buf = await rawSelection(c),
    env = energy(buf, 0.01);
  let peak = 0;
  for (const e of env) peak = Math.max(peak, e);
  let avg = 0,
    last = -1;
  const found = [];
  for (let i = 1; i < env.length - 1; i++) {
    avg = avg * 0.93 + env[i - 1] * 0.07;
    const t = (i * 0.01) / c.speed;
    if (
      t - last > 0.23 &&
      env[i] > 0.12 * peak &&
      env[i] > avg * 1.38 &&
      env[i] > env[i - 1] * 1.16
    ) {
      found.push({ t: offsetOf(c) + t, beat: true });
      last = t;
    }
  }
  if (!found.length) throw Error("No clear rhythmic peaks were detected");
  checkpoint();
  markers = markers.filter((m) => !m.beat).concat(found);
  refresh();
  fitSequence();
  const gaps = found
    .slice(1)
    .map((m, i) => m.t - found[i].t)
    .sort((a, b) => a - b);
  return (
    found.length +
    " peaks marked" +
    (gaps.length
      ? " · roughly " +
        Math.round(60 / gaps[Math.floor(gaps.length / 2)]) +
        " BPM"
      : "")
  );
}
function beatCuts() {
  const beats = markers
    .filter((m) => m.beat && m.t < total())
    .map((m) => m.t)
    .sort((a, b) => a - b);
  if (!beats.length) throw Error("Detect beats first");
  const next = [];
  let splits = 0;
  for (const c of clips) {
    const begin = start(c),
      end = begin + duration(c);
    let prev = begin;
    function part(t) {
      const first = prev === begin;
      next.push({
        ...c,
        id: first ? c.id : uid(),
        in: c.kind === "image" ? 0 : c.in + (prev - begin) * c.speed,
        out: c.kind === "image" ? t - prev : c.in + (t - begin) * c.speed,
        fx: first ? c.fx : "Cut",
      });
      prev = t;
    }
    for (const t of beats)
      if (t - prev >= 0.36 && end - t > 0.25) {
        part(t);
        splits++;
      }
    part(end);
  }
  if (!splits) throw Error("No peaks inside clips");
  if (splits > 300) throw Error("Select a shorter beat range for this edit");
  checkpoint();
  clips = next;
  selected = clips[0];
  refresh();
  return splits + " visual cuts made. Ctrl+Z to undo.";
}
function audibleIntervals(buf) {
  const rms = energy(buf, 0.02),
    sorted = [...rms].sort((a, b) => a - b),
    peak = sorted.at(-1);
  if (peak < 0.001) throw Error("No clear speech signal");
  const gate = Math.max(
    0.001,
    Math.min(peak * 0.075, sorted[Math.floor(0.12 * rms.length)] * 2.7 + 0.002),
  );
  const ranges = [];
  let last = -1000;
  for (let i = 0; i < rms.length; i++)
    if (rms[i] > gate) {
      if (i - last > 26) ranges.push([Math.max(0, i * 0.02 - 0.12), 0]);
      ranges.at(-1)[1] = Math.min(buf.duration, (i + 1) * 0.02 + 0.16);
      last = i;
    }
  return ranges.filter(([a, b]) => b - a >= 0.12);
}
async function cutSilence() {
  const c = requireSound(),
    base = offsetOf(c),
    ranges = audibleIntervals(await rawSelection(c));
  const kept = ranges.reduce((n, [a, b]) => n + (b - a) / c.speed, 0),
    saved = duration(c) - kept;
  if (saved < 0.25 || !ranges.length)
    throw Error("No long quiet gaps detected");
  if (ranges.length > 250)
    throw Error("Trim the selection before removing this many pauses");
  const list = clips.includes(c) ? clips : layers,
    index = list.indexOf(c);
  if (index < 0) throw Error("Selection changed");
  checkpoint();
  shiftFollowing(c, -saved);
  let pos = base;
  const parts = ranges.map(([a, b], i) => {
    const segment = {
      ...c,
      id: i ? uid() : c.id,
      fx: i ? "Cut" : c.fx,
      in: c.in + a,
      out: Math.min(c.out, c.in + b),
    };
    if (list === layers) segment.start = pos;
    pos += duration(segment);
    return segment;
  });
  list.splice(index, 1, ...parts);
  const updated = [];
  for (const l of layers) {
    if (l.sourceClip !== c.id) {
      updated.push(l);
      continue;
    }
    let at = base;
    for (let i = 0; i < ranges.length; i++) {
      const [a, b] = ranges[i],
        s = base + a / c.speed,
        e = base + b / c.speed;
      const left = Math.max(s, l.start),
        right = Math.min(e, l.start + duration(l));
      if (right - left > 0.05)
        updated.push({
          ...l,
          id: uid(),
          sourceClip: parts[i].id,
          start: at + left - s,
          out: right - left,
          timings: undefined,
        });
      at += duration(parts[i]);
    }
  }
  layers = updated;
  selected = parts[0];
  time = base;
  refresh();
  return "Removed " + saved.toFixed(2) + " s. Other tracks keep their timing.";
}
async function denoise(samples) {
  if (!rnModel) {
    const mod =
      await import("https://cdn.jsdelivr.net/npm/@jitsi/rnnoise-wasm@0.2.1/dist/rnnoise-sync.js");
    const create = mod.default || mod.createRNNWasmModule;
    rnModel = await create();
  }
  const m = rnModel,
    state = m._rnnoise_create(0),
    ptr = m._malloc(480 * 4),
    idx = ptr / 4;
  try {
    const dest = new Float32Array(samples.length);
    for (let i = 0; i < samples.length + 480; i += 480) {
      for (let j = 0; j < 480; j++)
        m.HEAPF32[idx + j] = (samples[i + j] || 0) * 32768;
      m._rnnoise_process_frame(state, ptr, ptr);
      if (i)
        for (let j = 0; j < 480 && i - 480 + j < dest.length; j++)
          dest[i - 480 + j] = m.HEAPF32[idx + j] / 32768;
    }
    samples.set(dest);
  } finally {
    m._free(ptr);
    m._rnnoise_destroy(state);
  }
}
async function cleanSpeech(ai, normal = false, bass = false) {
  const c = requireSound(),
    base = offsetOf(c),
    input = await rawSelection(c, 48000);
  let mode = normal ? "Normalized" : bass ? "Bass" : ai ? "AI voice" : "Voice";
  if (ai)
    try {
      await denoise(input.getChannelData(0));
    } catch {
      mode = "Voice (offline fallback)";
    }
  const off = new OfflineAudioContext(1, input.length, 48000),
    src = off.createBufferSource();
  src.buffer = input;
  let end = src;
  if (!normal) {
    const filter = off.createBiquadFilter();
    filter.type = bass ? "lowshelf" : "highpass";
    filter.frequency.value = bass ? 155 : 95;
    filter.gain.value = 6;
    end.connect(filter);
    end = filter;
    if (!bass) {
      const comp = off.createDynamicsCompressor();
      comp.threshold.value = -22;
      comp.ratio.value = 3;
      comp.attack.value = 0.006;
      comp.release.value = 0.18;
      end.connect(comp);
      end = comp;
    }
  }
  end.connect(off.destination);
  src.start();
  const processed = await off.startRendering(),
    ch = processed.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < ch.length; i++) peak = Math.max(peak, Math.abs(ch[i]));
  if (peak < 0.0001) throw Error("No audible signal after processing");
  let gain = 1;
  for (let i = 0; i < ch.length; i++) {
    if (mode.startsWith("Voice")) {
      const target = Math.abs(ch[i]) < peak * 0.014 ? 0.18 : 1;
      gain += (target - gain) * (target > gain ? 0.06 : 0.0006);
    }
    ch[i] *= (gain * 0.91) / peak;
  }
  const a = await readAsset(
    new File([wav(processed)], mode + ".wav", { type: "audio/wav" }),
  );
  if (![...clips, ...layers].includes(c)) throw Error("Clip changed");
  showAsset(a);
  add(a);
  selected.start = base;
  selected.speed = c.speed;
  selected.volume = c.volume || 100;
  c.muted = true;
  time = base;
  refresh();
  return mode + " track added. Original muted.";
}
