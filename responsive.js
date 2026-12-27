"use strict";
(()=>{
  const mobile=matchMedia("(max-width:1100px), (pointer:coarse) and (max-width:1250px)");
  const main=document.body, menu=$("menu17"), dock=$("dock17"), seek=$("seek17");
  const panes=[
    ["timeline","Timeline","M3 5h18v5H3zM3 14h9v5H3zM16 14h5v5h-5z"],
    ["media","Media","M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M15 8h1"],
    ["audio","Audio","M3 10v4M7 6v12M12 3v18M17 7v10M21 10v4"],
    ["edit","Edit","M3 7h8m5 0h5M3 17h3m5 0h10M11 5h5v4h-5zM6 15h5v4H6z"],
    ["tools","Tools","M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 17.5h7M17.5 14v7"]
  ];
  function setMenu(on){
    main.classList.toggle("menuOpen",on);
    menu.setAttribute("aria-expanded",String(on));
  }
  menu.onclick=()=>setMenu(!main.classList.contains("menuOpen"));
  document.addEventListener("pointerdown",e=>{
    if(!e.target.closest("#project17,#menu17"))setMenu(false);
  });
  document.addEventListener("keydown",e=>{if(e.key==="Escape")setMenu(false)});
  $("project17").addEventListener("click",e=>{if(e.target.closest("button"))setMenu(false)});
  window.mobilePane=id=>{
    if(!mobile.matches)return;
    setMenu(false);
    main.dataset.pane=id;
    for(const b of dock.children)b.setAttribute("aria-pressed",String(b.dataset.to===id));
    if(id==="timeline" && !playing)requestAnimationFrame(()=>reveal(time));
    if(id==="tools")requestAnimationFrame(()=>{
      const active=$("tabs").querySelector(".active");
      if(active)$("tabs").scrollLeft=active.offsetLeft-$("tabs").offsetLeft-16;
    });
  };
  for(const [id,title,path] of panes){
    const b=document.createElement("button");
    b.dataset.to=id;
    b.innerHTML='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>'+title;
    b.onclick=()=>{
      if(id==="media")$("media").click();
      else if(id==="audio")$("sound").click();
      else if(id==="tools")$("bench").click();
      else mobilePane(id);
    };
    dock.append(b);
  }
  window.mobileClock=()=>{
    if(!mobile.matches)return;
    const span=total();
    seek.disabled=!span;
    seek.value=span?Math.round(time/span*10000):0;
    seek.setAttribute("aria-valuetext",stamp(time));
  };
  seek.oninput=()=>{pause();time=+seek.value*total()/10000;draw();reveal(time)};
  function adjust(){
    setMenu(false);
    if(mobile.matches){if(total())mobilePane("timeline");else $("media").click();mobileClock()}
    else delete main.dataset.pane;
    requestAnimationFrame(()=>{updateFrame();reveal(time)});
  }
  mobile.addEventListener("change",adjust);
  adjust();
  $("undo").setAttribute("aria-label","Undo");
  $("redo").setAttribute("aria-label","Redo");
  $("play").setAttribute("aria-label","Play or pause");
  $("ratio").setAttribute("aria-label","Aspect ratio");
  $("full").onclick=async()=>{
    if(main.classList.contains("bigPreview")){main.classList.remove("bigPreview");return}
    if(document.fullscreenElement)return document.exitFullscreen();
    try{if(!canvas.requestFullscreen)throw Error(); await canvas.requestFullscreen()}
    catch{main.classList.add("bigPreview")}
  };
  document.addEventListener("keydown",e=>{if(e.key==="Escape")main.classList.remove("bigPreview")});
})();
(()=>{
  const actions=$("soundActions"),full=$("full"),main=document.body;
  const mq=matchMedia("(max-width:1100px), (pointer:coarse) and (max-width:1250px)");
  const buttons=["song","detach","extract","wav"].map(id=>{
    const el=$(id),anchor=document.createComment(id);
    el.before(anchor);
    return {el,anchor,title:el.textContent};
  });
  const names=["＋ Add audio","Extract audio","From another video","Save WAV"];
  function expand(open){
    main.classList.toggle("bigPreview",open);
    full.textContent=open?"Done":"Expand";
    full.setAttribute("aria-label",open?"Close expanded preview":"Expand preview");
  }
  const desktopFull=full.onclick;
  function layout(){
    const compact=mq.matches;
    buttons.forEach(({el,anchor,title},i)=>{
      if(compact)actions.append(el);else anchor.after(el);
      el.textContent=compact?names[i]:title;
    });
    expand(false);
    if(compact)full.onclick=()=>expand(!main.classList.contains("bigPreview"));
    else {full.textContent="⛶";full.onclick=desktopFull}
  }
  layout();mq.addEventListener("change",layout);
  $("stage").addEventListener("dblclick",e=>{
    if(mq.matches&&selected?.kind!=="text"&&e.target===canvas)expand(!main.classList.contains("bigPreview"));
  });
  document.addEventListener("keydown",e=>{if(mq.matches&&e.key==="Escape")expand(false)});
  for(const el of [$("quickText"),$("quickAudio")])el.addEventListener("click",()=>{if(mq.matches)expand(false)},true);
})();
