"use strict";
const sketchExamples = {
  "Solar drift": `// A seamless loop. Change the palette or orbit count.
const phase = p * TAU
const s = Math.min(w, h)
const sky = ctx.createLinearGradient(0, 0, w, h)
sky.addColorStop(0, "#100f32")
sky.addColorStop(1, "#260e36")
ctx.fillStyle = sky
ctx.fillRect(0, 0, w, h)

for (let i = 0; i < 440; i++) {
  const x = rand() * w, y = rand() * h
  ctx.fillStyle = "rgba(255,255,246,.5)"
  ctx.fillRect(x, y, s * .0016, s * .0016)
}

ctx.translate(w/2, h/2)
ctx.rotate(-.37)
const radius = s * .222
const glow = ctx.createRadialGradient(
  0, 0, radius, 0, 0, s * .68)
glow.addColorStop(0, "#ff684e66")
glow.addColorStop(1, "#60143600")
ctx.fillStyle = glow
ctx.fillRect(-s, -s, s*2, s*2)

function sun() {
  const ink = ctx.createLinearGradient(
    0, -radius, 0, radius)
  ink.addColorStop(0, "#fff4ac")
  ink.addColorStop(.48, "#ff9969")
  ink.addColorStop(1, "#ed306f")
  ctx.fillStyle = ink
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, TAU)
  ctx.fill()
}

function ring(i, front) {
  const r = s * (.30 + i * .043)
  const y = r * (.28 + .06 * sin(phase))
  ctx.strokeStyle = "rgba(255,216,188,.44)"
  ctx.lineWidth = s * .0015
  ctx.beginPath()
  ctx.ellipse(0,0,r,y,0,
    front ? 0 : Math.PI,
    front ? Math.PI : TAU)
  ctx.stroke()
  const a = i * 1.71 + phase * (1 + i%2)
  if ((sin(a) >= 0) !== front) return
  ctx.fillStyle = i%2 ? "#87ffe5" : "#fff7c9"
  ctx.beginPath()
  ctx.arc(r*cos(a),y*sin(a),
    s*(.008 + .003*i),0,TAU)
  ctx.fill()
}

for(let i=0;i<7;i++) ring(i,false)
sun()
for(let i=0;i<7;i++) ring(i,true)`,
  "Neon title · overlay": `// Black disappears with Screen blend.
const title = "GMX STUDIO"
const s = Math.min(w, h)
ctx.fillStyle = "black"
ctx.fillRect(0,0,w,h)
const ease = 1 - (1-Math.min(p*4,1))**4
ctx.translate(w/2,h*(.65-.15*ease))
ctx.globalAlpha = Math.min(ease,(1-p)*6)
ctx.font = "900 "+s*.13+"px sans-serif"
ctx.textAlign = "center"
ctx.textBaseline = "middle"
ctx.shadowBlur = s*.024
ctx.shadowColor = "#49ffc7"
ctx.fillStyle = "#ebfff6"
ctx.fillText(title,0,0,w*.88)
ctx.fillStyle = "#58ffd3"
ctx.fillRect(-s*.35*ease,s*.105,s*.7*ease,s*.006)`,
  "Tunnel rush": `ctx.fillStyle = "#080617"
ctx.fillRect(0,0,w,h)
ctx.translate(w/2,h/2)
const size = Math.max(w,h)
for(let i=0;i<44;i++) {
  const z = (i/44+p)%1
  const r = size*.86*z**3
  ctx.save()
  ctx.rotate(z*2 + TAU*p)
  ctx.strokeStyle = "hsl("+(180+135*z)+",96%,63%)"
  ctx.lineWidth = Math.max(1, r*.019)
  ctx.globalAlpha = Math.min(1,z*5)
  ctx.strokeRect(-r,-r,2*r,2*r)
  ctx.restore()
}`,
  "Embers · overlay": `ctx.fillStyle = "#000"
ctx.fillRect(0,0,w,h)
ctx.globalCompositeOperation = "lighter"
for(let i=0;i<180;i++) {
  const u = (rand()+p*(1+i%2))%1
  const x = w*rand()+w*.045*sin(u*12+i)
  const y = h*(1.05-u*1.1)
  const r = h*(.001+rand()*.007)
  ctx.globalAlpha = sin(Math.PI*u)
  ctx.fillStyle = i%3 ? "#fa6231" : "#ffd578"
  ctx.beginPath()
  ctx.arc(x,y,r,0,TAU)
  ctx.fill()
}`,
  "Retro terrain": `const sky = ctx.createLinearGradient(0,0,0,h)
sky.addColorStop(0,"#20185a")
sky.addColorStop(.6,"#ff7196")
sky.addColorStop(1,"#de9955")
ctx.fillStyle=sky
ctx.fillRect(0,0,w,h)
ctx.fillStyle="#ffdf94"
ctx.beginPath()
ctx.arc(w*.65,h*.43,h*.19,0,TAU)
ctx.fill()
for(let j=0;j<6;j++) {
  ctx.fillStyle="hsl("+(293-j*6)+",47%,"+(43-j*6)+"%)"
  ctx.beginPath()
  ctx.moveTo(0,h)
  for(let i=0;i<=360;i++){
    const a=i*.025+2*j+p*TAU*(1+j)
    const y=.55+.085*j+.06*sin(a)+.028*cos(3*a)
    ctx.lineTo(w*i/360,h*y)
  }
  ctx.lineTo(w,h)
  ctx.fill()
}`,
  "Starter · orbit": `// t = seconds, p = fraction of the animation.
ctx.fillStyle = "#121528"
ctx.fillRect(0, 0, w, h)

const x = w * (.5 + .32 * cos(TAU*p))
const y = h * (.5 + .32 * sin(TAU*p))
ctx.fillStyle = "#c2fa65"
ctx.beginPath()
ctx.arc(x, y, Math.min(w,h)*.09, 0, TAU)
ctx.fill()`,
};
