"use strict";
// Only the fixed bridge runs inside the sandboxed page. Each sketch runs in a
// disposable dedicated worker. The editor sends source and timing, never media.
function bridge() {
  let worker;
  window.onmessage = (e) => {
    if (e.source !== parent) return;
    const msg = e.data;
    if (msg.type === "init") {
      worker?.terminate();
      const prefix =
        '"use strict";\nfunction render(ctx,w,h,t,p,frame,fps,duration,TAU,sin,cos,lerp,rand){\n';
      const suffix = "\n}\n(" + workerMain.toString() + ")();";
      const url = URL.createObjectURL(
        new Blob([prefix, msg.source, suffix], { type: "text/javascript" }),
      );
      worker = new Worker(url);
      worker.onerror = (err) => {
        err.preventDefault();
        parent.postMessage(
          {
            error: "Line " + Math.max(1, err.lineno - 2) + " · " + err.message,
          },
          "*",
        );
      };
      worker.onmessage = (event) => {
        const d = event.data;
        if (d?.bitmap instanceof ImageBitmap)
          parent.postMessage(d, "*", [d.bitmap]);
        else if (d?.ready || d?.error) parent.postMessage(d, "*");
      };
    } else if (msg.type === "frame") worker?.postMessage(msg);
  };
  function workerMain() {
    let canvas, ctx;
    self.onmessage = ({ data: m }) => {
      const { w, h, i, fps, count } = m;
      try {
        if (!canvas || canvas.width !== w || canvas.height !== h) {
          canvas = new OffscreenCanvas(w, h);
          ctx = canvas.getContext("2d");
        }
        if (ctx.reset) ctx.reset();
        else canvas.width = w;
        let seed = 713;
        const rand = () => {
          seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        render(
          ctx,
          w,
          h,
          i / fps,
          i / count,
          i,
          fps,
          count / fps,
          Math.PI * 2,
          Math.sin,
          Math.cos,
          (a, b, t) => a + (b - a) * t,
          rand,
        );
        const bitmap = canvas.transferToImageBitmap();
        self.postMessage({ bitmap, i }, [bitmap]);
      } catch (err) {
        const match = String(err.stack).match(/:(\d+):\d+/);
        self.postMessage({
          error:
            (match ? "Line " + Math.max(1, Number(match[1]) - 2) + " · " : "") +
            err.message,
        });
      }
    };
    self.postMessage({ ready: true });
  }
  parent.postMessage({ boot: true }, "*");
}
function makeRuntime(source) {
  const page = document.createElement("iframe");
  page.hidden = true;
  page.setAttribute("sandbox", "allow-scripts");
  page.referrerPolicy = "no-referrer";
  page.srcdoc =
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; connect-src 'none'; base-uri 'none'\"><script>(" +
    bridge.toString() +
    ")();<\/script>";
  let request,
    timer,
    dead = false;
  function close(error = Error("Stopped")) {
    if (dead) return;
    dead = true;
    clearTimeout(timer);
    window.removeEventListener("message", message);
    page.remove();
    request?.reject(error);
    request = null;
  }
  function pending(ms) {
    return new Promise((resolve, reject) => {
      request = { resolve, reject };
      timer = setTimeout(
        () =>
          close(
            Error(
              "Time limit reached. Check for an endless loop or reduce the drawing work.",
            ),
          ),
        ms,
      );
    });
  }
  function message(e) {
    if (e.source !== page.contentWindow || dead) return;
    const m = e.data;
    if (m.boot) {
      page.contentWindow.postMessage({ type: "init", source }, "*");
      return;
    }
    if (m.error) {
      close(Error(String(m.error).slice(0, 400)));
      return;
    }
    if (!request) {
      m.bitmap?.close();
      return;
    }
    if (m.ready || m.bitmap instanceof ImageBitmap) {
      clearTimeout(timer);
      request.resolve(m.bitmap);
      request = null;
    }
  }
  window.addEventListener("message", message);
  const ready = pending(5000);
  document.body.append(page);
  return {
    ready,
    close,
    frame(spec, i) {
      if (dead || request)
        return Promise.reject(Error("Run the sketch again."));
      const response = pending(3500);
      page.contentWindow.postMessage(
        {
          type: "frame",
          w: spec.width,
          h: spec.height,
          count: spec.count,
          fps: spec.fps,
          i,
        },
        "*",
      );
      return response;
    },
  };
}

const cs = $("codeStudio"),
  srcEditor = $("sourceCode"),
  csView = $("sketchCanvas");
let csRuntime,
  csToken = 0,
  csPlaying = false,
  csFrame = 0,
  csJob,
  csTarget,
  loadedSource = "",
  draftCode = "",
  draftExample;
const csTitle = () => $("sketch").value || "Custom";
function csLog(text, bad = false) {
  $("csLog").textContent = text;
  $("csLog").classList.toggle("bad", bad);
}
function csSpec(preview = false) {
  const [x, y] = $("csRatio").value.split(":").map(Number),
    fps = +$("csFPS").value;
  const size = preview ? 540 : +$("csSize").value;
  const count = Math.max(
    1,
    Math.round(fps * clamp(+$("csDuration").value, 0.1, 120)),
  );
  const pixels = (n) => 2 * Math.round((size * n) / Math.min(x, y) / 2);
  return { width: pixels(x), height: pixels(y), fps, count };
}
function dimensions() {
  const spec = csSpec();
  $("csDimensions").textContent =
    spec.width + " × " + spec.height + " · " + spec.fps + " fps";
  $("csScrub").max = spec.count - 1;
  $("csTime").textContent =
    (csFrame / spec.fps).toFixed(2) +
    " / " +
    (spec.count / spec.fps).toFixed(2) +
    " s";
}
function csPause() {
  clearTimeout(scrubTimeout);
  csPlaying = false;
  csToken++;
  csRuntime?.close();
  csRuntime = null;
  $("csPlay").textContent = "▶ Play";
}
function lines() {
  $("lineNumbers").textContent = srcEditor.value
    .split("\n")
    .map((_, i) => i + 1)
    .join("\n");
  $("lineNumbers").scrollTop = srcEditor.scrollTop;
}
function setSource(value) {
  srcEditor.value = value;
  loadedSource = value;
  lines();
  srcEditor.scrollTop = srcEditor.scrollLeft = 0;
}
async function previewJS(play = true, frame = 0) {
  if (csJob) return;
  csPause();
  const token = csToken;
  csPlaying = play;
  $("csPlay").textContent = play ? "Pause" : "▶ Play";
  const spec = csSpec(true),
    runtime = (csRuntime = makeRuntime(srcEditor.value));
  csFrame = Math.min(frame, spec.count - 1);
  dimensions();
  csLog("Starting preview…");
  try {
    await runtime.ready;
    const startTime = performance.now(),
      base = csFrame;
    let prior = -1;
    while (cs.open && token === csToken) {
      const next =
        (base +
          Math.floor(((performance.now() - startTime) * spec.fps) / 1000)) %
        spec.count;
      if (next !== prior) {
        const bitmap = await runtime.frame(spec, next);
        if (token !== csToken) {
          bitmap.close();
          break;
        }
        if (csView.width !== spec.width || csView.height !== spec.height) {
          csView.width = spec.width;
          csView.height = spec.height;
        }
        const g = csView.getContext("2d");
        g.clearRect(0, 0, csView.width, csView.height);
        g.drawImage(bitmap, 0, 0);
        bitmap.close();
        if (prior < 0) csLog("Running locally · Preview scaled to fit");
        csFrame = next;
        prior = next;
        $("csScrub").value = next;
        dimensions();
      }
      if (!play) {
        csLog("Paused · Frame " + csFrame);
        break;
      }
      await new Promise(requestAnimationFrame);
    }
  } catch (e) {
    if (token === csToken) {
      csPause();
      csLog(e.message, true);
    }
  }
}
function readSketch() {
  return {
    source: srcEditor.value,
    label: csTitle(),
    ratio: $("csRatio").value,
    size: $("csSize").value,
    fps: $("csFPS").value,
    seconds: $("csDuration").value,
  };
}
function openStudio(clip = null) {
  if (loading || mic || modal.open)
    return say("Finish the active task before opening Code Studio");
  pause();
  stopSolo();
  csTarget = clip;
  const preset = clip?.sketch;
  const label = preset?.label || draftExample || Object.keys(sketchExamples)[0];
  draftExample = label;
  $("sketch").value = label;
  $("csRatio").value = preset?.ratio || $("ratio").value;
  if (preset) {
    $("csSize").value = preset.size;
    $("csFPS").value = preset.fps;
    $("csDuration").value = preset.seconds;
  }
  $("csInsert").textContent = clip ? "Update clip" : "Add clip";
  $("csOverlay").hidden = !!clip;
  $("csOverlay").disabled = !clips.length;
  setSource(preset?.source ?? (draftCode || sketchExamples[label]));
  cs.showModal();
  csFrame = 0;
  dimensions();
  if (preset || draftCode) {
    csView.getContext("2d").clearRect(0, 0, csView.width, csView.height);
    csLog("Review the code and press Run to preview it.");
  } else previewJS();
}
function closeStudio() {
  if (csJob) return;
  if (
    csTarget &&
    srcEditor.value !== csTarget.sketch.source &&
    srcEditor.value !== loadedSource &&
    !confirm("Close without updating this clip? Choose Cancel to keep editing.")
  )
    return;
  if (!csTarget) {
    draftCode =
      srcEditor.value === sketchExamples[csTitle()] ? "" : srcEditor.value;
    draftExample = csTitle();
  }
  csPause();
  cs.close();
}
$("codeOpen").onclick = () => openStudio();
$("closeCode").onclick = closeStudio;
cs.oncancel = (e) => {
  e.preventDefault();
  if (csJob) $("csCancel").click();
  else closeStudio();
};
cs.addEventListener("keydown", (e) => {
  e.stopPropagation();
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    e.preventDefault();
    previewJS();
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    $("saveSource").click();
  }
});
for (const label of Object.keys(sketchExamples))
  $("sketch").add(new Option(label, label));
$("sketch").add(new Option("Custom", "Custom"));
$("sketch").onchange = () => {
  const old = draftExample;
  if (
    srcEditor.value !== loadedSource &&
    !confirm("Replace your unsaved code with this example?")
  ) {
    $("sketch").value = old || "Custom";
    return;
  }
  draftExample = csTitle();
  setSource(sketchExamples[csTitle()] || "// Draw one frame here\n");
  previewJS();
};
srcEditor.onkeydown = (e) => {
  if (e.key === "Tab") {
    e.preventDefault();
    srcEditor.setRangeText(
      "  ",
      srcEditor.selectionStart,
      srcEditor.selectionEnd,
      "end",
    );
    srcEditor.oninput();
  }
};
srcEditor.oninput = () => {
  csPause();
  lines();
  csLog("Edited · Ctrl+Enter to run");
};
srcEditor.onscroll = () => ($("lineNumbers").scrollTop = srcEditor.scrollTop);
$("runJS").onclick = () => previewJS();
$("csPlay").onclick = () => {
  if (csPlaying) {
    csPause();
    csLog("Paused · Frame " + csFrame);
  } else previewJS(true, csFrame);
};
let scrubTimeout;
$("csScrub").oninput = () => {
  clearTimeout(scrubTimeout);
  csPause();
  scrubTimeout = setTimeout(() => {
    if (cs.open) previewJS(false, +$("csScrub").value);
  }, 65);
};
for (const id of ["csSize", "csFPS", "csDuration", "csRatio"])
  $(id).onchange = () => {
    $("csDuration").value = clamp(+$("csDuration").value, 0.1, 120);
    dimensions();
    if (csPlaying) previewJS();
  };
function saveSketch(blob, ext) {
  const a = document.createElement("a");
  a.download = csTitle().replace(/[^a-z0-9]+/gi, "-") + "." + ext;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
$("saveSource").onclick = () => {
  saveSketch(new Blob([srcEditor.value], { type: "text/javascript" }), "js");
  loadedSource = srcEditor.value;
};
$("loadSource").onclick = () => $("sourceFile").click();
$("sourceFile").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  if (file.size > 500000)
    return csLog("Please use a script under 500 KB.", true);
  csPause();
  $("sketch").value = "Custom";
  setSource(await file.text());
  csLog("Review your script before pressing Run.");
};
function renderUI(active) {
  $("csActions").hidden = active;
  $("csRendering").hidden = !active;
  for (const el of cs.querySelectorAll("input,select,button,textarea"))
    if (el.id !== "csCancel") el.disabled = active;
  if (!active) $("csOverlay").disabled = !clips.length;
}
async function runRender(mode) {
  if (csJob) return;
  csPause();
  const task = (csJob = new AbortController()),
    spec = csSpec(),
    data = readSketch();
  const worker = (csRuntime = makeRuntime(data.source));
  renderUI(true);
  $("csProgress").value = 0;
  csLog("Preparing full resolution…");
  let inserted = false;
  try {
    await worker.ready;
    if (mode === "png") {
      const bitmap = await worker.frame(
        spec,
        Math.min(csFrame, spec.count - 1),
      );
      const tmp = document.createElement("canvas");
      tmp.width = spec.width;
      tmp.height = spec.height;
      tmp.getContext("2d").drawImage(bitmap, 0, 0);
      bitmap.close();
      const blob = await new Promise((r) => tmp.toBlob(r));
      if (!blob) throw Error("PNG encoding failed");
      if (task.signal.aborted) throw Error("Cancelled");
      saveSketch(blob, "png");
    } else {
      const video = await encodeSketch(
        spec,
        (i) => worker.frame(spec, i),
        (n) => {
          $("csProgress").value = n / spec.count;
          csLog(
            "Rendering " +
              spec.width +
              " × " +
              spec.height +
              " · " +
              n +
              " / " +
              spec.count +
              " frames",
          );
        },
        task.signal,
      );
      if (mode === "video") saveSketch(video, "webm");
      else {
        const asset = await readAsset(
          new File([video], data.label + ".webm", { type: "video/webm" }),
        );
        if (task.signal.aborted) {
          URL.revokeObjectURL(asset.url);
          throw Error("Cancelled");
        }
        showAsset(asset);
        if (csTarget) {
          checkpoint();
          players.get(csTarget.id)?.el.pause();
          players.delete(csTarget.id);
          Object.assign(csTarget, {
            asset: asset.id,
            id: uid(),
            in: 0,
            out: asset.el.duration,
            sketch: data,
          });
          selected = csTarget;
          time = offsetOf(selected);
        } else if (mode === "overlay") {
          layerFrom(asset);
          Object.assign(selected, {
            scale: 100,
            blend: "screen",
            sketch: data,
            muted: true,
          });
        } else {
          const first = !clips.length;
          add(asset);
          if (first) {
            $("ratio").value = data.ratio;
            resize();
          }
          Object.assign(selected, { sketch: data, muted: true });
        }
        inserted = true;
        refresh();
        fitSequence();
      }
    }
    csLog("Done · " + spec.width + " × " + spec.height);
  } catch (e) {
    csLog(task.signal.aborted ? "Cancelled" : e.message, true);
  } finally {
    worker.close();
    csJob = null;
    renderUI(false);
    if (inserted) {
      closeStudio();
      say("Animation added · Edit code in the Inspector");
    }
  }
}
$("csCancel").onclick = () => {
  csJob?.abort();
  csRuntime?.close();
};
for (const [buttonID, mode] of Object.entries({
  csPNG: "png",
  csVideo: "video",
  csOverlay: "overlay",
  csInsert: "clip",
}))
  $(buttonID).onclick = () => runRender(mode);
