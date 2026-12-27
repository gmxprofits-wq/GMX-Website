"use strict";
let monitorBus, cropTarget, gesture;
const previewRects=new Map(), frameBox=$("bounds"), stageBox=$("stage");
const fullCrop=[0,0,1,1];
function focusTitle(){
  window.mobilePane?.("edit");
  const input=document.querySelector("#props .typeHere input");
  if(input){ $("props").scrollTop=0; input.focus(); input.select(); }
}
$("quickText").onclick=()=>$("title").click();
$("quickAudio").onclick=()=>selectedSound(false);
$("cropMode").onclick=()=>{
  pause();
  cropTarget=cropTarget===selected?null:selected;
  draw();
  if(cropTarget) say("Drag an edge or corner to crop. Click Done to finish.");
};
$("resetFrame").onclick=()=>{
  const c=selected;
  if(!c || !["video","image"].includes(c.kind))return;
  checkpoint();
  delete c.crop;
  Object.assign(c,{x:0,y:0,scale:c.overlay?42:100});
  if(c.keys?.length)savePose(c);
  cropTarget=null;
  refresh();
};
function rememberBounds(c,g,[w,h]){
  const m=g.getTransform();
  if(!(w>0 && h>0) || Math.abs(m.a*m.d-m.b*m.c)<1e-8)return;
  previewRects.set(c,{m,w,h,rect:c.crop||fullCrop});
}
function displayRect(){
  const b=canvas.getBoundingClientRect();
  const k=Math.min(b.width/canvas.width,b.height/canvas.height);
  return {k,x:b.left+(b.width-canvas.width*k)/2,y:b.top+(b.height-canvas.height*k)/2};
}
function localPoint(e,view,box){
  const p=box.m.inverse().transformPoint({x:(e.clientX-view.x)/view.k,y:(e.clientY-view.y)/view.k});
  return [p.x/box.w+.5,p.y/box.h+.5];
}
function hitLayer(e,view){
  for(const [c,b] of [...previewRects].reverse()){
    const [u,v]=localPoint(e,view,b), [l,t,r,d]=b.rect;
    if(u>=l&&u<=r&&v>=t&&v<=d)return c;
  }
}
const grips=["00","20","22","02","10","21","12","01"].map(code=>{
  const h=document.createElement("i");
  h.dataset.grip=code;
  frameBox.append(h);
  return h;
});
function updateFrame(){
  monitorLevel();
  const box=previewRects.get(selected);
  const video=selected?.kind==="video", media=video||selected?.kind==="image";
  if(cropTarget!==selected || playing)cropTarget=null;
  const cropping=!!cropTarget;
  $("quickAudio").disabled=!video;
  $("cropMode").disabled=!media || !box;
  $("resetFrame").disabled=!media;
  $("cropMode").textContent=cropping?"Done":"Crop";
  $("cropMode").classList.toggle("active",cropping);
  frameBox.hidden=!box || playing || modal.open;
  if(frameBox.hidden)return;
  const {m,w,h,rect:[l,t,r,d]}=box, v=displayRect(), stage=stageBox.getBoundingClientRect();
  const p=m.transformPoint({x:(l-.5)*w,y:(t-.5)*h});
  const sx=Math.hypot(m.a,m.b),sy=Math.hypot(m.c,m.d);
  const width=(r-l)*w*sx*v.k,height=(d-t)*h*sy*v.k;
  Object.assign(frameBox.style,{
    width:width+"px",height:height+"px",
    left:v.x-stage.left+p.x*v.k+"px",top:v.y-stage.top+p.y*v.k+"px",
    transform:'matrix('+[m.a/sx,m.b/sx,m.c/sy,m.d/sy,0,0].join(',')+')'
  });
  frameBox.classList.toggle("cutting",cropping);
  grips.forEach((g,i)=>{
    g.hidden=i>=4&&!cropping;
    const [x,y]=Array.from(g.dataset.grip,Number);
    g.style.left=(x*50)+"%";g.style.top=(y*50)+"%";
    const a=Math.atan2((x-1)*m.b+(y-1)*m.d,(x-1)*m.a+(y-1)*m.c);
    g.style.cursor=["ew","nwse","ns","nesw"][(Math.round(a*4/Math.PI)+8)%4]+"-resize";
    g.title=cropping?"Drag to crop":"Drag to resize";
  });
}
new ResizeObserver(updateFrame).observe(stageBox);
function startGesture(e){
  if(e.button!==0||modal.open||gesture)return;
  if(playing){pause();draw()}
  const view=displayRect(), grip=e.target.dataset.grip;
  const c=grip?selected:hitLayer(e,view);
  if(!c)return;
  if(e.pointerType!=="touch")e.preventDefault();
  selected=c;
  const b=previewRects.get(c);
  const [u,v]=localPoint(e,view,b);
  const text=c.kind==="text", pose=c.keys?.length?poseAt(c,clipFraction(c)):c;
  const {x,y,scale}=pose,size=c.size;
  const [l,t,r,d]=b.rect;
  const [gx,gy]=Array.from(grip||"11",Number);
  const ax=gx===0?r:l,ay=gy===0?d:t;
  const origin=b.m.transformPoint({x:(ax-.5)*b.w,y:(ay-.5)*b.h});
  const dx=(b.m.e-origin.x)/canvas.width*100,dy=(b.m.f-origin.y)/canvas.height*100;
  let moved=false;
  gesture=e.pointerId;
  stageBox.setPointerCapture(gesture);
  inspect(); timeline(); updateFrame();
  stageBox.onpointermove=ev=>{
    if(ev.pointerId!==gesture)return;
    const mx=(ev.clientX-e.clientX)/view.k,my=(ev.clientY-e.clientY)/view.k;
    if(!moved){
      if(Math.hypot(mx,my)*view.k<2)return;
      checkpoint(); moved=true;
      if(c.keys?.length) Object.assign(c,{x,y,scale});
    }
    const [a,f]=localPoint(ev,view,b);
    if(grip&&cropTarget===c){
      c.crop=[
        gx===0?clamp(l+a-u,0,r-.025):l,gy===0?clamp(t+f-v,0,d-.025):t,
        gx===2?clamp(r+a-u,l+.025,1):r,gy===2?clamp(d+f-v,t+.025,1):d
      ];
    }else if(grip){
      const vx=(gx===0?l-r:r-l)*b.w,vy=(gy===0?t-d:d-t)*b.h;
      const factor=1+((a-u)*b.w*vx+(f-v)*b.h*vy)/(vx*vx+vy*vy);
      if(text)c.size=clamp(size*factor,2,35);
      else{
        c.scale=clamp(scale*factor,5,800);
        c.x=clamp(x+dx*(c.scale/scale-1),-100,100);
        c.y=clamp(y+dy*(c.scale/scale-1),-100,100);
      }
    }else{
      c.x=clamp(x+mx*100/canvas.width,text?0:-100,100);
      c.y=clamp(y+my*100/canvas.height,text?0:-100,100);
    }
    if(c.keys?.length && !(grip&&cropTarget===c))savePose(c);
    draw();
  };
  stageBox.onlostpointercapture=ev=>{
    if(ev.pointerId!==gesture)return;
    gesture=null;
    stageBox.onpointermove=null;
    refresh();
  };
}
stageBox.addEventListener("pointerdown",e=>{
  if(e.target===canvas||e.target.dataset.grip)startGesture(e);
});
stageBox.ondblclick=e=>{
  if(selected?.kind==="text")focusTitle();
};
stageBox.addEventListener("wheel",e=>{
  const c=selected;
  if(!previewRects.has(c)||playing||cropTarget||e.ctrlKey||gesture)return;
  if(e.pointerType!=="touch")e.preventDefault();
  checkpoint();
  const factor=Math.exp(-Math.sign(e.deltaY)*.08);
  if(c.kind==="text")c.size=clamp(c.size*factor,2,35);
  else{
    if(c.keys?.length){
      const {x,y,scale}=poseAt(c,clipFraction(c));
      Object.assign(c,{x,y,scale});
    }
    c.scale=clamp(c.scale*factor,5,800);
    if(c.keys?.length)savePose(c);
  }
  refresh();
},{passive:false});
const meterSamples=new Float32Array(1024);
function monitorLevel(){
  const meter=$("outputMeter");
  if(!playing||!monitorBus){meter.value=0; return}
  monitorBus.getFloatTimeDomainData(meterSamples);
  let peak=0;
  for(const sample of meterSamples)peak=Math.max(peak,Math.abs(sample));
  meter.value=Math.max(meter.value-2,60+20*Math.log10(Math.max(peak,.001)));
}
