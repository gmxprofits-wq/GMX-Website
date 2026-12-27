"use strict";
// The original film and a 48 kHz copy of its soundtrack are bundled for file:// use.
const gmxEnd=(()=>{
  const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const movie=new Blob([bytes(endCardData[0])],{type:"video/mp4"});
  const samples=new Int16Array(bytes(endCardData[1]).buffer);
  const pcm=new AudioBuffer({sampleRate:48000,length:144000,numberOfChannels:2});
  const left=pcm.getChannelData(0);
  for(let i=0;i<samples.length;i++)left[i]=samples[i]/32768;
  pcm.copyToChannel(left,1);
  function paintEnd(g,src){
    const {width:w,height:h}=g.canvas;
    const scale=Math.min(w/1920,h/1080);
    const box=[(w-1920*scale)/2,(h-1080*scale)/2,1920*scale,1080*scale];
    g.fillStyle="black";g.fillRect(0,0,w,h);
    if(src instanceof HTMLVideoElement)g.drawImage(src,...box);
    else src.draw(g,...box);
  }
  async function append(g,video,sound,at,fps,check,report){
    const m=Mediabunny;
    const input=new m.Input({formats:m.ALL_FORMATS,source:new m.BlobSource(movie)});
    try{
      const track=await input.getPrimaryVideoTrack();
      const sink=new m.VideoSampleSink(track);
      const ticks=Array.from({length:fps*3},(_,i)=>i/fps+1e-6);
      let n=0;
      await sound.add(pcm);
      for await(const sample of sink.samplesAtTimestamps(ticks)){
        if(!sample)throw Error("Could not decode the GMX ending.");
        try{
          check();
          paintEnd(g,sample);
          await video.add(at+n/fps,1/fps);
          ++n;await report(n);
        }finally{sample.close()}
      }
      if(n!==ticks.length)throw Error("Incomplete GMX ending.");
    }finally{input.dispose()}
  }
  // Standalone downloads are branded here. Editable timeline clips use encodeSketch.
  async function standalone(spec,frameAt,progress,signal){
    const {width,height,count,fps}=spec,m=Mediabunny;
    const surface=document.createElement("canvas");surface.width=width;surface.height=height;
    const g=surface.getContext("2d",{alpha:false});
    const target=new m.BufferTarget(),output=new m.Output({format:new m.WebMOutputFormat(),target});
    const bitrate=Math.min(68000000,Math.max(4500000,Math.round(width*height*fps*.16)));
    const codec=await m.canEncodeVideo("vp9",{width,height,bitrate})?"vp9":"vp8";
    const video=new m.CanvasSource(surface,{codec,bitrate,keyFrameInterval:2});
    const sound=new m.AudioBufferSource({codec:"opus",bitrate:160000});
    const check=()=>{if(signal.aborted)throw Error("Render cancelled")};
    const length=Math.round(count/fps*48000);
    let pos=0;
    output.addVideoTrack(video,{frameRate:fps});output.addAudioTrack(sound);
    try{
      await output.start();
      for(let i=0;i<count;i++){
        check();
        while(pos<length && pos<=i/fps*48000){
          const size=Math.min(48000,length-pos);
          await sound.add(new AudioBuffer({length:size,sampleRate:48000,numberOfChannels:2}));pos+=size;
        }
        const img=await frameAt(i);
        try{g.drawImage(img,0,0,width,height)}finally{img.close()}
        await video.add(i/fps,1/fps);progress(i+1);
      }
      await append(g,video,sound,count/fps,fps,check,n=>progress(count+n));
      check();await output.finalize();check();
      return new Blob([target.buffer],{type:"video/webm"});
    }catch(e){try{await output.cancel()}catch{}throw e}
    finally{surface.width=surface.height=1}
  }
  let live,source,raf;
  function reset(){
    cancelAnimationFrame(raf);
    if(live){live.pause();URL.revokeObjectURL(live.src);live=null}
    if(source){try{source.stop()}catch{}source.disconnect();source=null}
  }
  async function prepare(){
    reset();live=document.createElement("video");
    live.muted=true;live.playsInline=true;
    const wait=ready(live,"loadeddata");live.src=URL.createObjectURL(movie);await wait;
  }
  async function playLive(){
    try{
      $("renderState").textContent="Adding GMX Studio ending…";
      paintEnd(ctx,live);
      await live.play();
      if(aborted||!live)return;
      source=audio.createBufferSource();source.buffer=pcm;source.connect(monitorBus);source.start();
      const start=audio.currentTime;
      function tick(){
        if(aborted||!live)return;
        const t=audio.currentTime-start;
        paintEnd(ctx,live);
        $("progress").value=(total()+t)/(total()+3);
        if(t>=3){if(recorder?.state==="recording")recorder.stop()}
        else raf=requestAnimationFrame(tick);
      }
      tick();
    }catch(e){aborted=true;if(recorder?.state==="recording")recorder.stop();say("Could not play the ending. Try Fast export.")}
  }
  return {append,standalone,prepare,playLive,reset};
})();
