"use strict";
// Capture samples directly. A voice-over never needs a browser-specific compressed recording decoder.
const pcmProcessor = `
class StudioCapture extends AudioWorkletProcessor{
 constructor(options){
  super();
  this.channels=options.processorOptions.channels;
  this.size=2048;this.buffer=new Int16Array(this.size*this.channels);
  this.pos=0;this.peak=0;this.active=true;
  this.port.onmessage=()=>{this.active=false;this.flush();this.port.postMessage({done:true})}
 }
 flush(){
  if(!this.pos)return;
  const data=this.buffer.slice(0,this.pos);
  this.port.postMessage({data,peak:this.peak},[data.buffer]);
  this.pos=0;this.peak=0;
 }
 process(inputs){
  if(!this.active)return false;
  const input=inputs[0];if(!input.length)return true;
  for(let i=0;i<input[0].length;i++){
   for(let j=0;j<this.channels;j++){
    const x=(input[j]||input[0])[i];
    this.peak=Math.max(this.peak,Math.abs(x));
    this.buffer[this.pos++]=Math.max(-32768,Math.min(32767,Math.round(x*32767)));
   }
   if(this.pos===this.buffer.length)this.flush();
  }
  return true;
 }
}
registerProcessor("studio-capture",StudioCapture)`;
let workletReady,
  solo = null,
  cancelRead;
function audioNote(msg, notify = false) {
  $("audioStatus").textContent = msg;
  if (notify || $("music").hidden) say(msg);
}
function stopSolo() {
  if (solo) {
    solo.pause();
    solo.removeAttribute("src");
    solo = null;
  }
  $("previewAudio").textContent = "▷ Listen to selected track";
}
$("previewAudio").onclick = async () => {
  if (solo) return stopSolo();
  if (loading || mic) return say("Finish recording or processing first");
  const c = selected;
  if (!["audio", "video"].includes(c?.kind))
    return say("Select an audio or video clip");
  pause();
  const el = new Audio(assets.get(c.asset).soundURL || assets.get(c.asset).url);
  solo = el;
  el.currentTime = c.in;
  el.playbackRate = c.speed;
  el.onended = el.ontimeupdate = () => {
    if (solo === el && (el.ended || el.currentTime >= c.out)) stopSolo();
  };
  $("previewAudio").textContent = "■ Stop listening";
  try {
    await el.play();
  } catch {
    stopSolo();
    say("This track cannot be played in this browser.");
  }
};
async function loadCapture() {
  if (!audio.audioWorklet) return false;
  if (!workletReady)
    workletReady = (async () => {
      const url = URL.createObjectURL(
        new Blob([pcmProcessor], { type: "text/javascript" }),
      );
      try {
        await audio.audioWorklet.addModule(url);
        return true;
      } catch {
        return false;
      } finally {
        URL.revokeObjectURL(url);
      }
    })();
  return workletReady;
}
function waveFile(parts, channels, rate, frames, name) {
  if (frames < 1) throw Error("No audio samples received");
  const size = frames * channels * 2;
  if (size > 4294967200)
    throw Error("Recording exceeds WAV size limit. Use a shorter selection.");
  const v = new DataView(new ArrayBuffer(44));
  const tag = (at, s) => {
    for (const c of s) v.setUint8(at++, c.charCodeAt(0));
  };
  const u16 = (i, n) => v.setUint16(i, n, true),
    u32 = (i, n) => v.setUint32(i, n, true);
  tag(0, "RIFF");
  u32(4, size + 36);
  tag(8, "WAVEfmt ");
  u32(16, 16);
  u16(20, 1);
  u16(22, channels);
  u32(24, rate);
  u32(28, rate * channels * 2);
  u16(32, channels * 2);
  u16(34, 16);
  tag(36, "data");
  u32(40, size);
  const payload = new Blob(parts).slice(0, size);
  return new File([v, payload], name, { type: "audio/wav" });
}
async function capturePCM(source, channels, onLevel) {
  const rate = audio.sampleRate,
    parts = [];
  let frames = 0,
    top = 0,
    running = true,
    node,
    resolveDrain;
  const send = (data, peak) => {
    if (!running) return;
    parts.push(data);
    frames += data.length / channels;
    top = Math.max(top, peak);
    onLevel?.(peak, frames / rate);
  };
  if (await loadCapture()) {
    node = new AudioWorkletNode(audio, "studio-capture", {
      processorOptions: { channels },
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });
    node.port.onmessage = (e) => {
      if (e.data.done) resolveDrain?.();
      else send(e.data.data, e.data.peak);
    };
  } else {
    node = audio.createScriptProcessor(2048, channels, 1);
    node.onaudioprocess = (e) => {
      const n = e.inputBuffer.length,
        out = new Int16Array(n * channels);
      let peak = 0;
      for (let ch = 0; ch < channels; ch++) {
        const x = e.inputBuffer.getChannelData(ch);
        for (let i = 0; i < n; i++) {
          peak = Math.max(peak, Math.abs(x[i]));
          out[i * channels + ch] = clamp(
            Math.round(x[i] * 32767),
            -32768,
            32767,
          );
        }
      }
      send(out, peak);
    };
  }
  const silent = audio.createGain();
  silent.gain.value = 0;
  source.connect(node);
  node.connect(silent);
  silent.connect(audio.destination);
  return async (name, maxSeconds = Infinity) => {
    if (node.port) {
      const drain = new Promise((r) => {
        resolveDrain = r;
      });
      node.port.postMessage("stop");
      await Promise.race([drain, new Promise((r) => setTimeout(r, 500))]);
      node.port.close();
    }
    running = false;
    source.disconnect();
    node.disconnect();
    silent.disconnect();
    if (!name) return;
    if (!frames)
      throw Error(
        "No samples arrived. Check your input device or try a longer recording.",
      );
    if (!top)
      throw Error(
        "The input was silent. Check the microphone or video audio track.",
      );
    return waveFile(
      parts,
      channels,
      rate,
      Math.min(frames, Math.round(maxSeconds * rate)),
      name,
    );
  };
}
async function putSound(file, at, clip) {
  const a = await readAsset(file);
  showAsset(a);
  time = at;
  add(a);
  selected.start = at;
  if (clip) {
    selected.speed = clip.speed;
    selected.volume = clip.volume || 100;
    selected.fadeIn = clip.fadeIn;
    selected.fadeOut = clip.fadeOut;
    selected.duck = clip.duck || "Off";
    clip.muted = true;
  }
  time = at;
  refresh();
  reveal(at);
  window.mobilePane?.("timeline");
  audioNote(
    "Added " +
      duration(selected).toFixed(2) +
      " s to Audio. Listen here or save as WAV.",
    true,
  );
}
async function voiceOver() {
  if (mic) {
    if (mic.state === "recording") await mic.stop();
    return;
  }
  if (loading || modal.open) return say("Wait for processing to finish");
  stopSolo();
  pause();
  const at = time >= total() ? 0 : time;
  let stream, capture;
  const btn = $("record");
  const reset = () => {
    stream?.getTracks().forEach((t) => t.stop());
    $("music").prepend(btn);
    btn.classList.remove("live");
    btn.textContent = "● Record voice-over";
    $("level").hidden = true;
    btn.disabled = false;
    mic = null;
  };
  mic = { state: "starting" };
  btn.disabled = true;
  try {
    setupAudio();
    await audio.resume();
    if (!navigator.mediaDevices?.getUserMedia)
      throw Error(
        "Open the extracted app in Edge or Chrome with microphone access.",
      );
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
      },
      video: false,
    });
    $("level").hidden = false;
    capture = await capturePCM(
      audio.createMediaStreamSource(stream),
      1,
      (peak, t) => {
        $("level").value = Math.min(1, peak * 2);
        btn.textContent = "■ Stop · " + stamp(t).slice(0, -3);
      },
    );
    mic = {
      state: "recording",
      stop: async () => {
        if (mic?.state !== "recording") return;
        mic.state = "stopping";
        pause();
        btn.disabled = true;
        try {
          const file = await capture("Voice-over.wav");
          stream.getTracks().forEach((t) => t.stop());
          await putSound(file, at);
        } catch (e) {
          audioNote(e.message, true);
        } finally {
          reset();
        }
      },
    };
    stream.getAudioTracks()[0].onended = () => mic?.stop?.();
    btn.disabled = false;
    document.body.append(btn);
    btn.classList.add("live");
    audioNote("Recording directly to WAV · Headphones recommended.");
    if (total()) await play();
  } catch (e) {
    if (capture) await capture(null);
    reset();
    audioNote(
      e.name === "NotAllowedError"
        ? "Allow microphone access in the browser, then try again."
        : e.name === "NotFoundError"
          ? "No microphone was detected."
          : e.message,
      true,
    );
  }
}
$("stopRead").onclick = () => cancelRead?.();
async function playbackExtract(file, clip) {
  const el = document.createElement("video"),
    url = URL.createObjectURL(file);
  let capture, watchdog, timer;
  const abort = new Promise((_, reject) => {
    cancelRead = () => reject(Error("Extraction cancelled."));
  });
  $("stopRead").hidden = false;
  try {
    el.playsInline = true;
    el.preload = "auto";
    const loaded = ready(el, "loadeddata");
    el.src = url;
    const timeout = new Promise((_, reject) => {
      watchdog = setTimeout(
        () =>
          reject(
            Error(
              "This video could not open. Try MP4 with AAC or WebM with Opus.",
            ),
          ),
        20000,
      );
    });
    await Promise.race([loaded, timeout, abort]);
    clearTimeout(watchdog);
    const from = clip?.in || 0,
      to = Math.min(clip?.out ?? Infinity, el.duration);
    if (!(to > from && Number.isFinite(to)))
      throw Error("Invalid video duration");
    if (from > 0.001) {
      const seek = ready(el, "seeked");
      el.currentTime = from;
      await Promise.race([seek, abort]);
    }
    const source = audio.createMediaElementSource(el);
    await audio.resume();
    const done = new Promise((resolve, reject) => {
      el.onended = resolve;
      el.onerror = () =>
        reject(Error("Video playback failed during extraction."));
      let last = performance.now(),
        pos = -1;
      timer = setInterval(() => {
        if (el.currentTime !== pos) {
          last = performance.now();
          pos = el.currentTime;
        }
        if (performance.now() - last > 15000)
          reject(Error("Video playback stalled. Keep the window active."));
        if (el.currentTime >= to) resolve();
        $("audioStatus").textContent =
          "Extracting in real time · " +
          Math.floor(clamp((el.currentTime - from) / (to - from), 0, 1) * 100) +
          "%";
      }, 45);
    });
    capture = await capturePCM(source, 2);
    await Promise.race([el.play(), abort]);
    await Promise.race([done, abort]);
    el.pause();
    const finish = capture;
    capture = null;
    return await finish(file.name + ".wav", to - from);
  } finally {
    clearTimeout(watchdog);
    clearInterval(timer);
    el.pause();
    if (capture) await capture(null);
    el.removeAttribute("src");
    el.load();
    URL.revokeObjectURL(url);
    cancelRead = null;
    $("stopRead").hidden = true;
  }
}
async function extract(file, clip, save = false) {
  stopSolo();
  pause();
  const at = clip ? offsetOf(clip) : time >= total() ? 0 : time;
  try {
    audioNote("Reading soundtrack…",true);
    let result;
    const isVideo=clip?.kind==="video" || (!clip && !file.type.startsWith("audio"));
    if(phoneMode() && isVideo && !$("compat").checked){
      tab("sound");
      if(!save && (!clip || (!clip.in && clip.out===assets.get(clip.asset).el.duration))){
        try{result=await phoneAAC(file)}
        catch(e){if(e.message.includes("cancelled"))throw e}
      }
      if(!result)result=await mobileSound(file,clip);
    }else if(isVideo){
      if($("compat").checked){soundCache.delete(file);$("compat").checked=false}
      try{
        result=sliceSound(await soundtrack(file),clip);
      }catch(error){
        if(error.message.includes("no audio stream")||error.message.includes("only silence")||error.message.includes("within this trim"))throw error;
        try{
          setupAudio();
          const decoded=await audio.decodeAudioData(await file.arrayBuffer());
          result=new File([wav(decoded,clip?.in,clip?.out)],file.name+".wav",{type:"audio/wav"});
        }catch{
          throw Error("Could not read video audio. "+error.message);
        }
      }
    }else if (
      save &&
      file.type === "audio/wav" &&
      clip?.in === 0 &&
      clip.out === assets.get(clip.asset).el.duration
    )
      result = file;
    else if ((!$("compat").checked && file.size < 256000000) || file.type === "audio/wav") {
      try {
        const buf = await decode(file);
        result = new File([wav(buf, clip?.in, clip?.out)], file.name + ".wav", {
          type: "audio/wav",
        });
      } catch (e) {
        if (!file.type.startsWith("video") && file.type.startsWith("audio"))
          throw e;
      }
    }
    if (!result) {
      setupAudio();
      await audio.resume();
      audioNote("Trying compatibility playback. Keep this window active.");
      result = await playbackExtract(file, clip);
    }
    if (clip && ![...clips,...layers].includes(clip)) throw Error("Clip changed. Select the video again.");
    if (save) {
      download(result, "wav");
      audioNote("WAV saved.");
    } else await putSound(result, at, clip);
  } catch (e) {
    audioNote(e.message || "Could not read a supported audio track.", true);
  }
}
