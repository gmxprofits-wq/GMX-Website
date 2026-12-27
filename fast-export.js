"use strict";
// Offline timeline rendering. No preview playback or wall-clock frame capture.
function exportFPS(){return $("preset14").value==="mobile"?24:30}
if(phoneMode()){$("res").value="720";$("preset14").value="mobile";resize()}
function exportBitrate(){
  if(exportFPS()===24)return ({540:2.6,720:4,1080:8,1440:16,2160:32})[$("res").value]*1e6;
  return ($("preset14").value==="quality"?{540:5,720:9,1080:18,1440:30,2160:60}:{540:3,720:6,1080:12,1440:22,2160:40})[$("res").value]*1e6;
}
function exportHint(){
  const live=$("engine14").value==="live";
  for(const o of $("format").options)o.disabled=live&&!!o.dataset.offline;
  if($("format").selectedOptions[0]?.disabled)$("format").selectedIndex=[...$("format").options].findIndex(o=>!o.disabled);
  $("renderState").textContent=live?exportFPS()+" fps · Keep this window visible during playback.":exportFPS()+" fps · Target bitrate "+exportBitrate()/1e6+" Mbps.";
  $("render").disabled=!$("format").value;
}
if(typeof Mediabunny!=="undefined" && window.VideoEncoder){
  if(![...$("format").options].some(o=>o.value.includes("mp4"))){
    const opt=new Option("MP4","video/mp4");
    opt.dataset.offline="1";$("format").prepend(opt);$("format").selectedIndex=0;
  }
}else $("engine14").value="live";
for(const id of ["engine14","preset14","res","format"])$(id).onchange=exportHint;
function assertRunning(){if(aborted)throw Error("Cancelled")}
// Mix one second at a time. V13 video soundtracks are seekable stereo PCM.
async function audioMixer(entries,streams){
  const tracks=[],cache=new Map(),rate=48000;
  for(const {clip:c,at} of entries){
    if(!["audio","video"].includes(c.kind)||c.muted||c.volume===0)continue;
    if(c.speed!==1)throw Error("Pitch-preserving speed change.");
    const a=assets.get(c.asset);
    if(phoneMode() && !a.soundURL && window.AudioDecoder){
      try{
        const src=await phoneReader(a.file,c.in,c.out);
        if(src){streams.push(src);tracks.push({c,at:Math.round(at*rate),len:Math.round(duration(c)*rate),src})}
        continue;
      }catch{if(a.file.size>64000000)throw Error("Using device playback for large audio.")}
    }
    if(!cache.has(a)){
      if(a.soundURL)cache.set(a,(await soundtrack(a.file)).pcm);
      else if(c.kind==="video" && /no audio stream|only silence/.test(a.soundLabel||""))continue;
      else {
        if(phoneMode() && a.file.size>64000000)throw Error("Using device playback for large audio.");
        const off=new OfflineAudioContext(2,1,rate);
        cache.set(a,await off.decodeAudioData(await a.file.arrayBuffer()));
      }
    }
    tracks.push({c,at:Math.round(at*rate),len:Math.round(duration(c)*rate),src:cache.get(a)});
  }
  if(!tracks.length)return null;
  const captions=layers.filter(l=>l.caption);
  return async (pos,n)=>{
    const buf=new AudioBuffer({length:n,numberOfChannels:2,sampleRate:rate});
    const left=buf.getChannelData(0),right=buf.getChannelData(1);
    for(const {c,at,len,src} of tracks){
      const begin=Math.max(pos,at),end=Math.min(pos+n,at+len);
      if(end<=begin)continue;
      const from=Math.round(c.in*rate)+begin-at;
      const streamed=src.read?await src.read(from,end-begin):null;
      const pcm=streamed || (src instanceof Blob?new Int16Array(await src.slice(from*4,(from+end-begin)*4).arrayBuffer()):null);
      const divisor=streamed?1:32768;
      const l=pcm?null:src.getChannelData(0),r=pcm?null:src.getChannelData(src.numberOfChannels>1?1:0);
      const duck=c.duck==="On"?captions.filter(q=>q.start-.08<end/rate&&q.start+duration(q)+.1>begin/rate):[];
      for(let i=begin;i<end;i++){
        const j=i-begin,k=i-pos;
        let gain=(c.volume??100)/100*Math.min(1,c.fadeIn?(i-at)/(rate*c.fadeIn):1,c.fadeOut?(at+len-i)/(rate*c.fadeOut):1);
        if(duck.length&&duck.some(q=>i/rate>=q.start-.08&&i/rate<q.start+duration(q)+.1))gain*=.26;
        left[k]+=gain*(pcm?(pcm[2*j]||0)/divisor:l[from+j]||0);
        right[k]+=gain*(pcm?(pcm[2*j+1]||0)/divisor:r[from+j]||0);
      }
    }
    return buf;
  };
}
async function fastExport(){
  const m=Mediabunny, started=performance.now(), seconds=total(), fps=exportFPS(),streams=[];
  const mp4=$("format").value.includes("mp4"),quality=$("preset14").value==="quality";
  const status=$("renderState"),prog=$("progress");
  const [rw,rh]=$("ratio").value.split(":").map(Number),scale=+$("res").value/Math.min(rw,rh);
  const w=2*Math.round(rw*scale/2),h=2*Math.round(rh*scale/2);
  const entries=[...clips,...layers].map(clip=>({clip,at:offsetOf(clip)}));
  const sources=new Map(),readers=new Map();
  let output,completed=false,encodedFrames=0;
  status.textContent="Preparing video and audio…";
  if(entries.some(e=>e.clip.matte&&e.clip.matte!=="Off"))throw Error("Background masking enabled.");
  async function videoInfo(c){
    if(!sources.has(c.asset)){
      const input=new m.Input({source:new m.BlobSource(assets.get(c.asset).file),formats:m.ALL_FORMATS});
      sources.set(c.asset,{input});
      const track=await input.getPrimaryVideoTrack();
      if(!track)throw Error("Video stream unavailable.");
      sources.set(c.asset,{input,track,first:await track.getFirstTimestamp()});
    }
    return sources.get(c.asset);
  }
  // Decode in presentation order, once per frame. Each layer has an independent cursor.
  async function frame(c,at,index){
    if(c.kind==="image")return assets.get(c.asset).el;
    let r=readers.get(c);
    if(!r){
      const {track,first}=await videoInfo(c);
      function* stamps(){
        for(let i=index;i<Math.ceil(seconds*fps)&&i/fps<at+duration(c);i++)
          yield Math.max(first,c.in+Math.max(0,i/fps-at)*c.speed+1e-6);
      }
      r={seq:new m.VideoSampleSink(track).samplesAtTimestamps(stamps())};
      readers.set(c,r);
    }
    if(r.index!==index){
      const next=await r.seq.next();
      if(next.value){r.sample?.close();r.sample=next.value}
      r.index=index;
    }
    if(!r.sample)throw Error("Video frame unavailable.");
    return r.sample;
  }
  const surface=document.createElement("canvas");surface.width=w;surface.height=h;
  const g=surface.getContext("2d",{alpha:false});
  let lastUpdate=0;
  async function progress(t,label){
    assertRunning();
    const now=performance.now();
    if(now-lastUpdate<120)return;
    lastUpdate=now;
    prog.value=Math.min(.99,t/(seconds+3));
    status.textContent=label+" · "+Math.floor(100*prog.value)+"% · "+(1000*t/Math.max(1,now-started)).toFixed(1)+"× real time";
    await new Promise(resolve=>setTimeout(resolve,0));
  }
  try{
    let config;
    {
      const codecs=mp4?["avc"]:quality?["vp9","vp8"]:["vp8","vp9"];
      for(const codec of codecs){
        const opts={bitrate:exportBitrate(),latencyMode:quality?"quality":"realtime"};
        for(const hardwareAcceleration of ["prefer-hardware","no-preference"]){
          if(await m.canEncodeVideo(codec,{...opts,width:w,height:h,hardwareAcceleration})){
            config={codec,...opts,hardwareAcceleration,keyFrameInterval:2,onEncodedPacket:()=>encodedFrames++};
            break;
          }
        }
        if(config)break;
      }
      if(!config)throw Error("Encoder unavailable for this resolution.");
    }
    const mixAudio=await audioMixer(entries,streams);
    const ac=mp4?"aac":"opus";
    if(mp4&&!await m.canEncodeAudio("aac",{numberOfChannels:2,sampleRate:48000,bitrate:192000}))
      MediabunnyAacEncoder.registerAacEncoder();
    assertRunning();
    const target=new m.BufferTarget();
    output=new m.Output({format:mp4?new m.Mp4OutputFormat():new m.WebMOutputFormat(),target});
    const video=new m.CanvasSource(surface,config);
    output.addVideoTrack(video,{frameRate:fps});
    const sound=new m.AudioBufferSource({codec:ac,bitrate:192000});
    if(sound)output.addAudioTrack(sound);
    await output.start();
    let pos=0;
    const end=Math.round(seconds*48000);
    async function mixUntil(t){
      if(!sound)return;
      while(pos<end&&pos<=t*48000){
        assertRunning();
        const n=Math.min(end-pos,48000);
        await sound.add(mixAudio?await mixAudio(pos,n):new AudioBuffer({length:n,sampleRate:48000,numberOfChannels:2}));pos+=n;
      }
    }
    {
      const base=entries.slice(0,clips.length), overlays=entries.filter(e=>e.clip.overlay);
      let idx=0;
      for(let i=0;i<Math.ceil(seconds*fps-1e-8);i++){
        time=i/fps;
        await mixUntil(time);
        while(idx+1<base.length&&base[idx+1].at<=time)idx++;
        g.fillStyle="#070709";g.fillRect(0,0,w,h);
        if(base.length){
          const {clip:c,at}=base[idx],local=time-at,el=await frame(c,at,i);
          const len=Math.min(c.length,duration(c));
          if(idx&&c.fx!=="Cut"&&local<len){
            const prev=base[idx-1].clip;
            const old=prev.kind==="image"?assets.get(prev.asset).el:readers.get(prev)?.sample;
            if(!old)throw Error("Transition frame unavailable.");
            transition(prev,c,el,w,h,local/len,g,old);
          }else paint(c,el,w,h,0,g);
          if(c.effect&&c.effect!=="None")applyFX(g,c.effect,local,c.power??65);
        }
        for(const {clip:c,at} of overlays)
          if(time>=at&&time<at+duration(c))paint(c,await frame(c,at,i),w,h,0,g);
        for(const l of layers)if(l.kind==="text"&&time>=l.start&&time<l.start+duration(l))
          renderTitle(l,time-l.start,w,h,g);
        // Free decoders after each clip and any outgoing transition finish.
        for(const [clip,r] of readers){
          if(r.index===i || (idx>0 && base[idx-1].clip===clip &&
              time-base[idx].at<base[idx].clip.length && base[idx].clip.fx!=="Cut"))continue;
          r.sample?.close();await r.seq.return();readers.delete(clip);
        }
        await video.add(time,Math.min(1/fps,seconds-time));
        await progress(time,"Encoding "+w+" × "+h);
      }
    }
    await mixUntil(seconds);
    await gmxEnd.append(g,video,sound,seconds,fps,assertRunning,n=>progress(seconds+n/fps,"Adding GMX ending"));
    status.textContent="Finishing video…";
    await output.finalize();completed=true;
    assertRunning();
    if(encodedFrames!==Math.ceil(seconds*fps-1e-8)+fps*3)throw Error("Encoder skipped frames.");
    if(!target.buffer?.byteLength)throw Error("No video produced.");
    download(new Blob([target.buffer],{type:mp4?"video/mp4":"video/webm"}),mp4?"mp4":"webm");
    const elapsed=(performance.now()-started)/1000;
    say(("Exported "+w+" × "+h)+" in "+elapsed.toFixed(1)+" s · "+((seconds+3)/elapsed).toFixed(1)+"× real time");
  }finally{
    if(output&&!completed)try{await output.cancel()}catch{}
    for(const stream of streams)try{await stream.close()}catch{}
    for(const r of readers.values()){r.sample?.close();try{await r.seq.return()}catch{}}
    for(const {input} of sources.values())input.dispose();
    surface.width=surface.height=1;
  }
}
