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
document.querySelectorAll('button.copy').forEach(button=>{
  button.onclick=async ()=>{
    const feedback = button.nextElementSibling;
    const url = new URL(button.dataset.url,location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      feedback.textContent='Link copied';
    } catch {
      feedback.textContent=url;
    }
  };
});

// A bundle of phase-shifted waveforms, drawn once and bent gently around the pointer.
const ribbon = $('#ribbon'), field = ribbon?.getContext('2d');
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
const root=document.documentElement;
const forced=matchMedia('(forced-colors: active)');
let tip, brushFrame=0;
function hidePointer() {
  root.classList.remove('swoosh');
  points.length=0;
  tip=null;
  cancelAnimationFrame(brushFrame);
  brushFrame=0;
  brush.clearRect(0,0,innerWidth,innerHeight);
}
function sweep(t){
  brushFrame=0;
  brush.clearRect(0,0,innerWidth,innerHeight);
  if(!tip) return;
  while(points.length && t-points[0].time>176) points.shift();
  brush.lineCap='round';
  for(let i=1;i<points.length;i++){
    const a=points[i-1], b=points[i], weight=Math.min(1,1-(t-a.time)/176);
    brush.lineWidth=.4+weight*3.4;
    brush.strokeStyle='rgba(255,82,29,'+(.8*weight)+')';
    brush.beginPath();
    brush.moveTo(a.x,a.y); brush.lineTo(b.x,b.y); brush.stroke();
  }
  // Keep the end of the swoosh visible when the mouse is still.
  brush.beginPath();
  brush.arc(tip.x,tip.y,4.25,0,Math.PI*2);
  brush.strokeStyle='#f7f7f2'; brush.lineWidth=2.5; brush.stroke();
  brush.fillStyle='#ff5726'; brush.fill();
  if(points.length) brushFrame=requestAnimationFrame(sweep);
}
function layout(){
  if(ribbon){
    fit(ribbon,field);
    cancelAnimationFrame(ribbonFrame);
    waves();
  }
  fit(trail,brush);
  cancelAnimationFrame(brushFrame);
  sweep(performance.now());
}
layout();
addEventListener('resize',layout);
function trackPointer(e){
  if(e.pointerType!=='mouse' || forced.matches) return hidePointer();
  if(ribbon && !reduce.matches && scrollY<innerHeight*1.4){
    target=e.clientX/innerWidth;
    if(!ribbonFrame) ribbonFrame=requestAnimationFrame(waves);
  }
  const t=performance.now();
  if(tip && t-tip.time>65) points.length=0;
  tip={x:e.clientX,y:e.clientY,time:t};
  if(!reduce.matches) points.push(tip);
  if(!brushFrame) sweep(t);
  root.classList.add('swoosh');
}
addEventListener('pointermove',trackPointer,{passive:true});
addEventListener('pointerdown',trackPointer,{passive:true});
document.addEventListener('pointerleave',hidePointer);
addEventListener('blur',hidePointer);
forced.addEventListener('change',hidePointer);
reduce.addEventListener('change',hidePointer);

// Each card is also a real link. Normal clicks stay here so the deck keeps playing.
const cards = [...document.querySelectorAll('a.feature')];
const title = document.title;
let currentPanel;
function syncPanel() {
  const card = cards.find(link => link.pathname === location.pathname);
  const panel = card && document.getElementById(card.dataset.target);
  if (currentPanel === panel) return;
  if (currentPanel) {
    const opener = cards.find(link => link.dataset.target === currentPanel.id);
    currentPanel.close();
    // Restore focus after the browser restores the previous fragment.
    setTimeout(() => {
      if (!currentPanel) opener?.focus({preventScroll:true});
    }, 0);
    document.body.append(trail);
    currentPanel = undefined;
    document.title = title;
  }
  if (!panel) return;
  currentPanel = panel;
  document.title = panel.querySelector('h3').textContent + ' | Krishen Mathur';
  panel.querySelector('.feedback').textContent = '';
  panel.append(trail); // The pointer must be above the modal and its backdrop.
  panel.showModal();
  panel.scrollTop = 0;
}
for (const link of cards) {
  const panel = document.getElementById(link.dataset.target);
  link.addEventListener('click', e => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    link.focus({preventScroll:true});
    history.pushState({project:link.pathname}, '', link.href);
    syncPanel();
  });
  function dismiss(e) {
    e.preventDefault();
    if (panel === currentPanel) history.back();
  }
  panel.addEventListener('cancel',dismiss);
  panel.querySelector('form').addEventListener('submit',dismiss);
  panel.addEventListener('click',e => {if(e.target === panel) dismiss(e);});
}
window.addEventListener('popstate', syncPanel);
function expandHash() {
  const item = document.getElementById(location.hash.slice(1));
  if (item?.matches('details')) {
    item.open = true;
    item.scrollIntoView({block:'start',behavior:'instant'});
  }
}
addEventListener('hashchange',expandHash);
expandHash();

if ($('#record')) {
const disc = $('#record'), label = $('.label'), hint = $('#spinText');
const track = $('#track'), control = $('#spin'), pauseButton = $('.stop-music');
const statusLine = $('#trackStatus');
track.volume = .55;
let gesture = null, frame = 0, deckInView = true;
const turn = 360 / 8;
function draw(seconds = track.currentTime) {
  label.style.transform = 'rotate(' + (seconds * turn % 360) + 'deg)';
}
function tick() {
  if (track.paused || gesture || reduce.matches || !deckInView) return;
  draw();
  frame = requestAnimationFrame(tick);
}
function update() {
  const playing = !track.paused;
  disc.setAttribute('aria-pressed', String(playing));
  control.classList.toggle('playing', playing);
  hint.textContent = playing ? 'Pause' : 'Play Side A';
  pauseButton.hidden = !playing || deckInView;
  cancelAnimationFrame(frame);
  tick();
}
function play() {
  statusLine.textContent = '';
  if (track.error) track.load();
  track.play().catch(error=>{
    if (error.name !== 'AbortError') statusLine.textContent = 'Audio unavailable. Tap to retry.';
    update();
  });
}
function toggle() { if(track.paused) play(); else track.pause(); }
track.addEventListener('play',update);
track.addEventListener('pause',update);
track.addEventListener('playing',update);
track.addEventListener('error',update);
reduce.addEventListener('change',update);
new IntersectionObserver(entries=>{
  deckInView = entries[0].isIntersecting;
  update();
}).observe(control);
control.onclick = toggle;
pauseButton.onclick = () => track.pause();
disc.addEventListener('click',event=>{ if(event.detail===0) toggle(); });

function wrap(time) {
  const duration = Number.isFinite(track.duration) && track.duration>0 ? track.duration : 64;
  return ((time % duration)+duration)%duration;
}
function seek(seconds) {
  const time = wrap(seconds);
  if (!track.readyState && track.preload==='none') track.preload='metadata';
  track.currentTime = time;
  draw(time);
}
disc.onkeydown = e => {
  if(e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
  e.preventDefault();
  seek(track.currentTime + (e.key==='ArrowLeft' ? -5 : 5));
};

const pointerAngle = (e,g) => Math.atan2(e.clientY-g.cy,e.clientX-g.cx)*180/Math.PI;
disc.onpointerdown = e => {
  if (!e.isPrimary || e.button!==0) return;
  const r=disc.getBoundingClientRect();
  gesture={id:e.pointerId,cx:r.left+r.width/2,cy:r.top+r.height/2,x:e.clientX,y:e.clientY,
    active:!track.paused,seconds:track.currentTime,drag:false};
  gesture.last=pointerAngle(e,gesture);
  disc.setPointerCapture(e.pointerId);
};
disc.onpointermove = e => {
  const g=gesture;
  if(!g || g.id!==e.pointerId) return;
  if(!g.drag){
    if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<5) return;
    g.drag=true;
    track.pause();
  }
  const current=pointerAngle(e,g);
  const delta=(current-g.last+540)%360-180;
  g.last=current;
  g.seconds=wrap(g.seconds+delta/turn);
  draw(g.seconds);
  hint.textContent = '0' + Math.floor(g.seconds/60) + ':' + String(Math.floor(g.seconds%60)).padStart(2,'0');
};
function release(e) {
  const g=gesture;
  if(!g || g.id!==e.pointerId) return;
  gesture=null;
  if(g.drag){
    seek(g.seconds);
    if(g.active) play();
  } else if(e.type==='pointerup') toggle();
  update();
}
disc.onpointerup=disc.onlostpointercapture=disc.onpointercancel=release;
}
