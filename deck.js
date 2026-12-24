'use strict';
const $ = selector => document.querySelector(selector);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const menu = $('#hamburger'), nav = $('#links');
function openMenu(show) {
  menu.setAttribute('aria-expanded', String(show));
  nav.classList.toggle('open', show);
}
menu.onclick = () => {
  const opening = !nav.classList.contains('open');
  openMenu(opening);
  if (opening) nav.querySelector('a').focus({preventScroll:true});
};
document.addEventListener('click', e => { if (!menu.contains(e.target)) openMenu(false); });
document.addEventListener('focusin',e=>{ if(!nav.contains(e.target) && e.target!==menu) openMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    openMenu(false);
    menu.focus();
  }
});
document.querySelectorAll('.feature').forEach(button => {
  const panel = document.getElementById(button.dataset.target);
  button.onclick = () => { panel.showModal(); panel.scrollTop = 0; };
  panel.onclick = event => { if (event.target === panel) panel.close(); };
});

function vinyl(pixels, size) {
  // Directional reflections on the walls of the grooves, in polar coordinates.
  let seed = 940;
  const noise = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const bands = Array.from({length:550},()=>noise()-.5);
  const {sin,cos,abs,pow,sqrt,atan2} = Math;
  const breaks = [.474,.583,.705,.832,.956];
  for (let y=0, p=0;y<size;y++) for(let x=0;x<size;x++,p+=4) {
    let u=(x+.5)/size*2-1, v=(y+.5)/size*2-1, d=sqrt(u*u+v*v);
    if(d>1) continue;
    let t=atan2(v,u), w=t-.97;
    let hi=pow(abs(cos(t-.69)),14), lo=pow(abs(cos(t+1.03)),19);
    let gleam=pow(abs(cos(t-.52)),120)*.32+pow(abs(cos(t+.98)),150)*.15;
    let spec=.78*hi+.39*lo+gleam+.1*cos(4*w)+.06;
    let key=.93-.24*v-.1*u;
    let beat=d*174+.16*sin(d*44)+.04*sin(t*2);
    let ridge=cos(beat*Math.PI*2);
    let thickness=bands[Math.round(beat)]+.32*sin(beat*.92)+.34*sin(beat*.36);
    let grain=(noise()-.5)*11;
    let luma=17+spec*key*74+grain+(ridge*7+thickness*8)*(1+.74*spec);
    for(let split of breaks) {
      if(abs(d-split)<.0055) luma=7+spec*key*29+grain*.5;
      if(abs(d-split-.0055)<.0016) luma+=20+spec*32;
    }
    if(d<.43) luma=10+spec*key*32+grain*.65+cos(d*920)*3;
    if(abs(d-.422)<.002||abs(d-.39)<.002) luma+=17;
    if(d>.969) luma=11+spec*key*38+grain*.45+cos(d*500)*3;
    if(d>.98) luma=12+33*spec+31*pow(cos((d-.984)*224),10)*(.98-v*.62);
    if(d>.995) luma=8+grain;
    pixels[p]=luma*.97;
    pixels[p+1]=luma;
    pixels[p+2]=luma*1.025+1;
    pixels[p+3]=255;
  }
}

const disc = $('#record'), label = $('.label'), hint = $('#spinText');
const canvas = $('#grooves'), ctx = canvas.getContext('2d');
const size = canvas.width = canvas.height = Math.min(1080, Math.max(720, Math.round(disc.clientWidth * devicePixelRatio)));
const bitmap = ctx.createImageData(size, size);
vinyl(bitmap.data, size);
ctx.putImageData(bitmap, 0, 0);

let angle = 0, speed = 0, spin = false, spinFrame = 0, then = 0, gesture = null;
function draw() { label.style.transform = 'rotate(' + angle + 'deg)'; }
function tick(now) {
  const dt = Math.min(42,now - then);
  then = now;
  angle = (angle + dt * speed) % 360;
  draw();
  if (!spin) speed *= Math.exp(-dt/510);
  spinFrame = Math.abs(speed)>.002 ? requestAnimationFrame(tick) : 0;
}
function start(on, velocity=0) {
  spin = on;
  disc.setAttribute('aria-pressed', String(on));
  hint.textContent = on ? 'Stop spinning' : 'Drag to spin';
  speed = spin ? .053 : velocity;
  cancelAnimationFrame(spinFrame);
  then = performance.now();
  if (speed) spinFrame = requestAnimationFrame(tick);
}
function toggle(){ start(!spin); }
$('#spin').onclick = toggle;
disc.addEventListener('click',e => { if (!e.detail) toggle(); });
disc.onkeydown = e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  start(false);
  angle += e.key === 'ArrowLeft' ? -15 : 15;
  draw();
};
const pointerAngle = (e,g) => Math.atan2(e.clientY-g.cy,e.clientX-g.cx)*180/Math.PI;
disc.onpointerdown = e => {
  if (!e.isPrimary || e.button !== 0) return;
  const r = disc.getBoundingClientRect();
  gesture = {id:e.pointerId,cx:r.left+r.width/2,cy:r.top+r.height/2,distance:0,t:e.timeStamp,active:spin,v:0};
  gesture.last = pointerAngle(e,gesture);
  disc.setPointerCapture(e.pointerId);
  start(false);
};
disc.onpointermove = e => {
  const g = gesture;
  if (!g || g.id !== e.pointerId) return;
  const current = pointerAngle(e,g), delta = (current-g.last+540)%360-180;
  g.last = current;
  g.distance += Math.abs(delta);
  g.v = .64*g.v+.36*delta/Math.max(8,e.timeStamp-g.t);
  g.t = e.timeStamp;
  angle += delta;
  draw();
};
disc.onpointerup = e => {
  const g=gesture;
  if (!g || g.id!==e.pointerId) return;
  gesture=null;
  if(g.distance<3) start(!g.active);
  else if (!reduce.matches && e.timeStamp-g.t<90) start(false,Math.max(-.7,Math.min(.7,g.v)));
};
disc.onlostpointercapture = () => {gesture=null;};
reduce.addEventListener('change',()=>start(false));

// A bundle of phase-shifted waveforms, drawn once and bent gently around the pointer.
const ribbon = $('#ribbon'), field = ribbon.getContext('2d');
const trail = $('#trail'), brush = trail.getContext('2d');
const fit=(element,context)=>{
  const scale=Math.min(devicePixelRatio,2);
  element.width=element.clientWidth*scale;
  element.height=element.clientHeight*scale;
  context.setTransform(scale,0,0,scale,0,0);
};
let target=.5, cursor=.5, ribbonFrame=0;
function waves(){
  const w=ribbon.clientWidth, h=ribbon.clientHeight;
  cursor += (target-cursor)*.13;
  field.clearRect(0,0,w,h);
  field.lineWidth=.87;
  field.strokeStyle='rgba(251,78,23,.61)';
  for(let i=0;i<19;i++){
    field.beginPath();
    const a=i/18;
    for(let x=0;x<=w+3;x+=3){
      const u=x/w, k=u*Math.PI*2;
      const bend=(cursor-.5)*.9*Math.sin(k);
      const y=h*(.5+.22*Math.sin(2.06*k+1.3*a+.6+bend)+.17*Math.sin(3.76*k-2.4*a-1.8+bend)+.065*Math.cos(5*k+3*a));
      field.lineTo(x,y);
    }
    field.stroke();
  }
  ribbonFrame = Math.abs(target-cursor)>.002 ? requestAnimationFrame(waves) : 0;
}
const points=[];
let brushFrame=0;
function sweep(t){
  brush.clearRect(0,0,innerWidth,innerHeight);
  while(points.length && t-points[0].time>176) points.shift();
  if(reduce.matches) points.length=0;
  brush.lineCap='round';
  for(let i=1;i<points.length;i++){
    const a=points[i-1], b=points[i], weight=Math.min(1,1-(t-a.time)/176);
    brush.lineWidth=.4+weight*3.4;
    brush.strokeStyle='rgba(255,82,29,'+(.8*weight)+')';
    brush.beginPath();
    brush.moveTo(a.x,a.y); brush.lineTo(b.x,b.y); brush.stroke();
  }
  brushFrame = points.length ? requestAnimationFrame(sweep) : 0;
}
function layout(){
  fit(ribbon,field);fit(trail,brush);
  cancelAnimationFrame(ribbonFrame);
  waves();
}
layout();
addEventListener('resize',layout);
addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse' || reduce.matches) return;
  if(scrollY<innerHeight*1.4){
    target=e.clientX/innerWidth;
    if(!ribbonFrame) ribbonFrame=requestAnimationFrame(waves);
  }
  const t=performance.now();
  if (points.length && t-points[points.length-1].time>65) points.length=0;
  points.push({x:e.clientX,y:e.clientY,time:t});
  if(!brushFrame)brushFrame=requestAnimationFrame(sweep);
},{passive:true});
document.addEventListener('pointerleave',()=>{points.length=0;});
