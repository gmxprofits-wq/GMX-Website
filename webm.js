"use strict";
// Silent, single-track VP9/VP8 WebM. Clusters begin on a keyframe.
// Times are expressed in milliseconds in the container and microseconds in WebCodecs.
function WebmWriter(width, height, fps, count, codec) {
  const bytes = (...n) => new Uint8Array(n);
  function integer(n) {
    const a = [];
    do {
      a.unshift(n % 256);
      n = Math.floor(n / 256);
    } while (n);
    return bytes(...a);
  }
  function size(n) {
    let length = 1;
    while (n >= 2 ** (7 * length) - 1) length++;
    return integer(n + 2 ** (7 * length));
  }
  function element(id, ...content) {
    const blob = new Blob(
      content.map((x) => (typeof x === "number" ? integer(x) : x)),
    );
    return new Blob([integer(id), size(blob.size), blob]);
  }
  const duration = new DataView(new ArrayBuffer(8));
  duration.setFloat64(0, (count * 1000) / fps);
  const header = element(
    0x1a45dfa3,
    element(0x4286, 1),
    element(0x42f7, 1),
    element(0x42f2, 4),
    element(0x42f3, 8),
    element(0x4282, "webm"),
    element(0x4287, 4),
    element(0x4285, 2),
  );
  const info = element(
    0x1549a966,
    element(0x2ad7b1, 1000000),
    element(0x4d80, "GMX"),
    element(0x5741, "GMX"),
    element(0x4489, duration),
  );
  const video = element(0xe0, element(0xb0, width), element(0xba, height));
  const tracks = element(
    0x1654ae6b,
    element(
      0xae,
      element(0xd7, 1),
      element(0x73c5, 1),
      element(0x83, 1),
      element(0x86, codec === "vp8" ? "V_VP8" : "V_VP9"),
      element(0x23e383, Math.round(1e9 / fps)),
      video,
    ),
  );
  const clusters = [],
    cues = [];
  let blocks = [],
    base = 0,
    position = info.size + tracks.size,
    frames = 0;
  function flush() {
    if (!blocks.length) return;
    const cluster = element(0x1f43b675, element(0xe7, base), ...blocks);
    cues.push(
      element(
        0xbb,
        element(0xb3, base),
        element(0xb7, element(0xf7, 1), element(0xf1, position)),
      ),
    );
    position += cluster.size;
    clusters.push(cluster);
    blocks = [];
  }
  this.write = (chunk) => {
    const stamp = Math.round(chunk.timestamp / 1000),
      key = chunk.type === "key";
    if (key) {
      flush();
      base = stamp;
    }
    const raw = new Uint8Array(chunk.byteLength + 4),
      view = new DataView(raw.buffer);
    raw[0] = 0x81;
    view.setInt16(1, stamp - base);
    raw[3] = key ? 128 : 0;
    chunk.copyTo(raw.subarray(4));
    blocks.push(element(0xa3, raw));
    frames++;
  };
  this.finish = () => {
    flush();
    if (frames !== count)
      throw Error("Encoder missed a frame. Try a lower resolution.");
    return new Blob(
      [
        header,
        element(
          0x18538067,
          info,
          tracks,
          ...clusters,
          element(0x1c53bb6b, ...cues),
        ),
      ],
      { type: "video/webm" },
    );
  };
}
async function encodeSketch(spec, frameAt, progress, signal) {
  if (!window.VideoEncoder)
    throw Error(
      "WebCodecs is unavailable. Use current Edge or Chrome, or save a PNG.",
    );
  const { width, height, fps, count } = spec;
  let config;
  for (const codec of ["vp09.00.51.08", "vp8"]) {
    const candidate = {
      codec,
      width,
      height,
      framerate: fps,
      bitrate: Math.min(
        68000000,
        Math.max(4500000, Math.round(width * height * fps * 0.16)),
      ),
      latencyMode: "quality",
      hardwareAcceleration: "no-preference",
    };
    if ((await VideoEncoder.isConfigSupported(candidate)).supported) {
      config = candidate;
      break;
    }
  }
  if (!config)
    throw Error(
      "This device cannot encode those settings. Try 1080p at 30 fps.",
    );
  const mux = new WebmWriter(width, height, fps, count, config.codec);
  let error;
  const encoder = new VideoEncoder({
    output: (chunk) => {
      try {
        mux.write(chunk);
      } catch (e) {
        error = e;
      }
    },
    error: (e) => (error = e),
  });
  const check = () => {
    if (signal.aborted) throw Error("Render cancelled");
    if (error) throw error;
  };
  try {
    encoder.configure(config);
    for (let i = 0; i < count; i++) {
      check();
      while (encoder.encodeQueueSize > 3) {
        await new Promise((resolve) => setTimeout(resolve, 8));
        check();
      }
      const img = await frameAt(i);
      const ts = Math.round((1e6 * i) / fps);
      let vf;
      try {
        check();
        vf = new VideoFrame(img, {
          timestamp: ts,
          duration: Math.round((1e6 * (i + 1)) / fps) - ts,
          alpha: "discard",
        });
        encoder.encode(vf, { keyFrame: i % (fps * 2) === 0 });
      } finally {
        vf?.close();
        img.close();
      }
      progress(i + 1);
    }
    await encoder.flush();
    check();
    return mux.finish();
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
}
