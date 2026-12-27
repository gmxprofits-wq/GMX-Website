"use strict";
// Runs in a dedicated worker. WORKERFS reads the original File on demand.
// PCM output is collected in bounded blocks, outside the WebAssembly heap.
function audioWorker(){
  self.onmessage=async ({data:{file,binary}})=>{
    try{
      const bytes=atob(binary), wasmBinary=new Uint8Array(bytes.length);
      for(let i=0;i<bytes.length;i++)wasmBinary[i]=bytes.charCodeAt(i);
      const core=await createFFmpegCore({wasmBinary});
      const fs=core.FS;
      fs.mkdir("/local");
      fs.mount(fs.filesystems.WORKERFS,{blobs:[{name:"media",data:file}]},"/local");
      let tracks=0,log=[];
      core.setLogger(({message})=>{
        if(/Stream #0:\d+.*Audio:/.test(message))tracks++;
        log.push(message);if(log.length>12)log.shift();
      });
      const input=["-hide_banner","-protocol_whitelist","file","-i","/local/media"];
      core.exec(...input);
      if(!tracks)throw Error(log.some(s=>s.includes("Video:"))?"This file has no audio stream.":"Unable to identify an audio stream.");
      core.setLogger(({message})=>{log.push(message);if(log.length>8)log.shift()});
      let best;
      for(let i=0;i<tracks;i++){
        core.reset();
        let parts=[],pos=0,peak=0,block=new Uint8Array(1048576);
        const flush=()=>{if(pos)parts.push(new Blob([block.subarray(0,pos)]));pos=0};
        const name="/stream"+i+".pcm";
        fs.writeFile(name,new Uint8Array(0));
        const node=fs.lookupPath(name).node;
        node.stream_ops={...node.stream_ops,write(stream,buffer,start,n){
          const end=start+n;
          for(let k=start;k+1<end;k+=2){
            let value=buffer[k]|buffer[k+1]<<8;
            peak=Math.max(peak,Math.abs(value>=32768?value-65536:value));
          }
          while(start<end){
            const size=Math.min(block.length-pos,end-start);
            block.set(buffer.subarray(start,start+size),pos);
            start+=size;pos+=size;
            if(pos===block.length)flush();
          }
          return n;
        }};
        const status=core.exec(...input,"-map","0:a:"+i,"-vn","-sn","-dn","-af","aresample=48000:async=1:first_pts=0","-ac","2","-c:a","pcm_s16le","-f","s16le",name);
        flush();
        if(status===0 && parts.length && (!best||peak>best.peak))
          best={pcm:new Blob(parts),peak,track:i+1,tracks};
        if(best?.peak>16)break;
      }
      if(!best)throw Error("Audio decoder failed: "+log.slice(-3).join(" ").slice(0,200));
      if(!best.peak)throw Error("All decoded audio tracks contain only silence.");
      self.postMessage(best);
    }catch(e){self.postMessage({error:e.message||String(e)})}
  };
}
const soundCache=new WeakMap();
let decoderLoad;
function loadSoundEngine(){
  if(!decoderLoad)decoderLoad=new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="vendor/decoder.js";
    script.onload=resolve;
    script.onerror=()=>reject(Error("Extract the whole ZIP, including vendor/decoder.js."));
    document.head.append(script);
  });
  return decoderLoad;
}
async function readSoundtrack(file){
  await loadSoundEngine();
  const url=URL.createObjectURL(new Blob([window.gmxDecoder.source,"\n;(",audioWorker.toString(),")()"],{type:"text/javascript"}));
  let worker;
  try{
    worker=new Worker(url);
    const data=await new Promise((resolve,reject)=>{
      worker.onerror=e=>reject(Error(e.message||"Audio worker unavailable"));
      worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);
      worker.postMessage({file,binary:window.gmxDecoder.binary});
    });
    const wav=waveFile([data.pcm],2,48000,Math.floor(data.pcm.size/4),file.name+".wav");
    return {...data,wav};
  }finally{worker?.terminate();URL.revokeObjectURL(url)}
}
function soundtrack(file){
  if(!soundCache.has(file))soundCache.set(file,readSoundtrack(file));
  return soundCache.get(file);
}
function sliceSound(data,clip){
  if(!clip)return data.wav;
  const from=Math.max(0,Math.round(clip.in*48000)),to=Math.min(Math.floor(data.pcm.size/4),Math.round(clip.out*48000));
  if(from>=to)throw Error("No audio within this trim. Extend the selection.");
  return waveFile([data.pcm.slice(from*4,to*4)],2,48000,to-from,data.wav.name);
}
