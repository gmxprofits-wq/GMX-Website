"use strict";
const phoneMode=()=>matchMedia("(max-width:1100px), (pointer:coarse) and (max-width:1250px)").matches;
function knownMedia(file){
  if(/^(audio|video|image)\//.test(file.type) && !(file.type==="video/mp4" && /\.m4a$/i.test(file.name)))return file;
  const ext=file.name.split(".").pop().toLowerCase();
  const type=({mp4:"video/mp4",m4v:"video/mp4",mov:"video/quicktime",webm:"video/webm",mkv:"video/x-matroska",m4a:"audio/mp4",mp3:"audio/mpeg",aac:"audio/aac",wav:"audio/wav",ogg:"audio/ogg",opus:"audio/ogg",flac:"audio/flac",aif:"audio/aiff",aiff:"audio/aiff",caf:"audio/x-caf",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp"})[ext];
  return type?new File([file],file.name,{type,lastModified:file.lastModified}):file;
}
function mediaReady(el,event,ms=20000){
  return new Promise((resolve,reject)=>{
    const done=error=>{
      clearTimeout(timer);
      el.removeEventListener(event,ok);el.removeEventListener("error",bad);
      error?reject(error):resolve();
    };
    const ok=()=>done(),bad=()=>done(Error("Cannot open this format. Try MP4, M4A, MP3 or WAV."));
    const timer=setTimeout(()=>done(Error("File timed out. Save it on this device and try again.")),ms);
    el.addEventListener(event,ok);el.addEventListener("error",bad);
  });
}
// Consume decoded samples sequentially, keeping at most the current packet and output block.
async function phoneReader(file,from,to){
  const m=Mediabunny,input=new m.Input({formats:m.ALL_FORMATS,source:new m.BlobSource(file)});
  let seq,chunk;
  try{
    const track=await input.getPrimaryAudioTrack();
    if(!track){input.dispose();return null}
    if(!await track.canDecode())throw Error("System audio decoder unavailable");
    const sink=new m.AudioBufferSink(track);
    seq=sink.buffers(Math.max(0,from-.1),to);
    const next=async()=>{chunk=(await seq.next()).value};
    await next();
    if(!chunk)throw Error("No sound in this range");
    return {
      async read(start,n){
        const out=new Float32Array(2*n);
        const stop=start+n;
        while(chunk){
          const {timestamp,buffer:b}=chunk;
          const base=Math.round(timestamp*48000);
          if(base>=stop)break;
          const end=base+Math.round(b.length*48000/b.sampleRate);
          const l=b.getChannelData(0),r=b.numberOfChannels>1?b.getChannelData(1):l;
          for(let i=Math.max(base,start);i<Math.min(end,stop);i++){
            const j=(i-base)*b.sampleRate/48000,k=Math.min(Math.floor(j),l.length-1),f=j-k;
            const p=(i-start)*2,hi=Math.min(k+1,b.length-1);
            out[p]=l[k]+(l[hi]-l[k])*f;out[p+1]=r[k]+(r[hi]-r[k])*f;
          }
          if(end>stop)break;
          await next();
        }
        return out;
      },
      async close(){try{await seq.return()}finally{input.dispose()}}
    };
  }catch(e){input.dispose();throw e}
}
async function phoneExtract(file,clip){
  const from=clip?.in||0;
  let to=clip?.out;
  if(!to){
    const input=new Mediabunny.Input({formats:Mediabunny.ALL_FORMATS,source:new Mediabunny.BlobSource(file)});
    try{to=await input.computeDuration()}finally{input.dispose()}
  }
  if(!(to>from&&Number.isFinite(to)))throw Error("Invalid audio length");
  const source=await phoneReader(file,from,to);
  if(!source)throw Error("This file has no audio stream.");
  const frames=Math.round((to-from)*48000),parts=[];
  let peak=0,cancelled=false;
  $("stopRead").hidden=false;cancelRead=()=>cancelled=true;
  try{
    for(let i=0;i<frames;i+=48000){
      if(cancelled)throw Error("Extraction cancelled.");
      const samples=await source.read(Math.round(from*48000)+i,Math.min(48000,frames-i));
      const pcm=new Int16Array(samples.length);
      for(let k=0;k<samples.length;k++){
        pcm[k]=Math.max(-32768,Math.min(32767,Math.round(samples[k]*32768)));
        peak=Math.max(peak,Math.abs(pcm[k]));
      }
      parts.push(new Blob([pcm]));
      if(i%144000===0){
        audioNote("Extracting audio · "+Math.floor(100*i/frames)+"%");
        await new Promise(r=>setTimeout(r,0));
      }
    }
    if(!peak)throw Error("Empty sound. Checking other tracks.");
    return waveFile(parts,2,48000,frames,file.name+".wav");
  }finally{cancelRead=null;$("stopRead").hidden=true;await source.close()}
}
async function mobileSound(file,clip){
  try{return await phoneExtract(file,clip)}
  catch(e){
    if(/cancelled|no audio stream/i.test(e.message))throw e;
    if(file.size<48000000 && (!clip||clip.out<240) && !/Empty sound/.test(e.message)){
      try{
        const off=new OfflineAudioContext(2,1,48000);
        const buf=await off.decodeAudioData(await file.arrayBuffer());
        return new File([wav(buf,clip?.in,clip?.out)],file.name+".wav",{type:"audio/wav"});
      }catch{}
    }
    audioNote("Trying the offline decoder…",true);
    return sliceSound(await soundtrack(file),clip);
  }
}
// For untrimmed AAC in MP4/MOV, copy just the compressed audio packets.
// This path also works on browsers without WebCodecs audio decoding.
async function phoneAAC(file){
  const m=Mediabunny,input=new m.Input({formats:m.ALL_FORMATS,source:new m.BlobSource(file)});
  let output,done=false,stopped=false;
  try{
    const tracks=await input.getAudioTracks();
    if(tracks.length!==1 || await tracks[0].getCodec()!=="aac")return null;
    const track=tracks[0],stamp=await track.getFirstTimestamp();
    if(Math.abs(stamp)>.04)return null;
    const decoderConfig=await track.getDecoderConfig();
    const target=new m.BufferTarget(),src=new m.EncodedAudioPacketSource("aac");
    output=new m.Output({format:new m.Mp4OutputFormat(),target});
    output.addAudioTrack(src);await output.start();
    let count=0;
    cancelRead=()=>stopped=true;$("stopRead").hidden=false;
    for await(const packet of new m.EncodedPacketSink(track).packets()){
      if(stopped)throw Error("Extraction cancelled.");
      if(packet.timestamp<-.0001)continue;
      await src.add(packet,count++?undefined:{decoderConfig});
      if(count%512===0)await new Promise(r=>setTimeout(r,0));
    }
    if(!count)return null;
    await output.finalize();done=true;
    return new File([target.buffer],file.name+".m4a",{type:"audio/mp4"});
  }finally{
    cancelRead=null;$("stopRead").hidden=true;
    if(output&&!done)try{await output.cancel()}catch{}
    input.dispose();
  }
}
