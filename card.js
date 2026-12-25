'use strict';

const $ = selector => document.querySelector(selector);
const root = document.documentElement;
const body = document.body;
const cover = $('.cover'), letter = $('.inside'), album = $('.album');
const back = $('#back'), opener = $('#open'), viewer = $('#viewer');
const music = $('#music'), track = $('#soundtrack'), motion = $('#motion');
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const out = 'cubic-bezier(.17,.77,.24,1)';
const settle = 'cubic-bezier(.16,1,.3,1)';
const swing = 'cubic-bezier(.5,.08,.21,1)';
const photos = [
  ['family','All five of us','Our family in matching plaid pajamas in front of the Christmas tree.','50% 52%'],
  ['branches','Our other Christmas tree','Clark, Cayson and Kinley stretch out their arms to make a second Christmas tree.','50% 57%'],
  ['wreath','All wrapped up','The three kids in a giant wreath made of bricks, topped with a big red bow.','50% 52%'],
  ['star','One brick at a time','The three kids between two reindeer beneath a towering tree made of colorful bricks.','50% 95%'],
  ['blue','Under the sea','A blue-lit family selfie at the aquarium with fish swimming overhead.'],
  ['sunday','Sunday best','The five of us dressed up in the sunshine, with Kinley in sparkling red shoes.','50% 70%'],
  ['year','A little of everything','Our year in snapshots, including the shore, a waterfall, family selfies, temple visits and senior night.']
];
const source = i => 'assets/photos/' + photos[i][0] + '.jpg';
const wrap = n => (n + photos.length) % photos.length;
let still = reduced.matches, wantSound = true, busy = false;
let index = 0, zoomIndex = 0, noticeTimer, audioSerial = 0;
let albumScroll = 0;
const animations = new Set();

// Keep the greeting in the current link. A missing or malformed name leaves
// the original cover in place, including when someone shares the base URL.
function familyFromLink(search) {
  const value = new URLSearchParams(search).get('to') || '';
  let name = value.normalize('NFC').replace(/[\s/]+$/u, '').trim()
    .replace(/[\s_]+/gu, ' ').replace(/\s+family$/i, '');
  if (name.length > 64 || !/\p{L}/u.test(name) ||
      !/^[\p{L}\p{M} .'’ʻʼ&‐‑-]+$/u.test(name)) return '';
  // Explicit mixed case keeps spellings such as McKay and de la Cruz.
  if (name === name.toLowerCase() || name === name.toUpperCase()) {
    name = name.toLowerCase().replace(/(^|[ '’ʻʼ‐‑-])(\p{L})/gu,
      (_, separator, letter) => separator + letter.toUpperCase());
  }
  return name + ' Family';
}
const family = familyFromLink(location.search);
if (family) {
  const recipient = $('#recipient');
  recipient.textContent = family;
  recipient.style.setProperty('--characters', Array.from(family).length);
  recipient.hidden = false;
  cover.classList.add('personalized');
}

function play(el, frames, duration, delay = 0, easing = out, fill = 'backwards') {
  if (still || !el.animate) return Promise.resolve();
  const effect = el.animate(frames, {duration, delay, easing, fill});
  animations.add(effect);
  return effect.finished.catch(() => {}).finally(() => animations.delete(effect));
}
function rise(el, delay = 0, distance = 13) {
  return play(el, [{opacity:0, transform:'translateY('+distance+'px)'},{opacity:1, transform:'none'}], 640, delay, settle);
}
function notice(message) {
  clearTimeout(noticeTimer);
  $('#notice').textContent = message;
  noticeTimer = setTimeout(() => { $('#notice').textContent = ''; }, 4000);
}
function musicStatus() {
  const sounding = wantSound && !track.paused;
  music.setAttribute('aria-pressed', String(wantSound));
  music.classList.toggle('playing', sounding);
  $('#musicText').textContent = wantSound ? 'Music on' : 'Music off';
  music.title = !wantSound ? 'Play music' : sounding ? 'Pause music' : 'Music starts when the card opens. Turn music off';
}
function startMusic() {
  if (!wantSound || !track.paused) return;
  const run = ++audioSerial;
  track.play().catch(error => {
    if (run !== audioSerial || error.name === 'AbortError') return;
    wantSound = false;
    musicStatus();
    notice(error.name === 'NotAllowedError' ? 'Tap Music to start the song.' : 'Music is unavailable. You can still open the card.');
  });
}
function stopMusic(rewind = false) {
  audioSerial++;
  track.pause();
  if (rewind && track.readyState) track.currentTime = 0;
  musicStatus();
}
music.onclick = () => {
  wantSound = !wantSound;
  if (wantSound) startMusic();
  else stopMusic();
  musicStatus();
};
['play','pause','playing'].forEach(e => track.addEventListener(e, musicStatus));

/* A small number of depth-sorted flakes, drawn only while visible. */
const canvas = $('#snow'), ctx = canvas.getContext('2d');
const painting = $('.winter picture');
let width, height, flakes = [], glints = [], embers = [], lamps = [];
let raf = 0, last = 0, time = 0, px = 0, py = 0;
const pointer = {x:-500, y:-500, dx:0, dy:0, seen:0};
const wind = {x:0,y:0};
const rand = (a,b) => a + Math.random()*(b-a);
const warmLamps = [[.091,.661],[.187,.802],[.456,.835],[.83,.71],[.847,.54],[.935,.75],[.11,.82],[.322,.794],[.557,.813],[.22,.518]];
const tallLamps = [[.105,.889],[.201,.914],[.472,.923],[.825,.895],[.886,.879],[.547,.917],[.229,.828]];
function makeGlow() {
  const glow = document.createElement('canvas');
  glow.width = glow.height = 100;
  const g = glow.getContext('2d'), grad = g.createRadialGradient(50,50,0,50,50,50);
  grad.addColorStop(0,'rgba(255,237,176,.88)');
  grad.addColorStop(.17,'rgba(255,187,89,.42)');
  grad.addColorStop(.55,'rgba(255,157,51,.09)');
  grad.addColorStop(1,'rgba(255,134,32,0)');
  g.fillStyle = grad;g.fillRect(0,0,100,100);
  return glow;
}
const bloom = makeGlow();
function resize() {
  width = canvas.clientWidth; height = canvas.clientHeight;
  const dpr = Math.min(devicePixelRatio || 1, 1.7);
  canvas.width = Math.round(width*dpr);
  canvas.height = Math.round(height*dpr);
  if (!ctx) return;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const count = Math.max(60,Math.min(215,Math.round(width*height/6100)));
  flakes = Array.from({length:count},(_,i) => {
    const z = (i/count)**1.6;
    return {x:rand(-12,width+12),y:rand(-10,height),z,r:.48+z*rand(.55,2.4),phase:rand(0,8),vx:0,vy:0};
  });
  glints = Array.from({length:Math.ceil(count*.16)},()=>({
    x:rand(0,width),y:rand(0,height*.65),r:rand(1.25,3.6),phase:rand(0,8)
  }));
  lamps = (width/height<=.9 ? tallLamps : warmLamps).map(([x,y])=>({
    x:width*(x*1.022-.011),y:height*(y*1.022-.011),r:Math.max(12,width*.027),phase:rand(0,8)
  }));
}
function sparkle(x,y,r,alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffe4ae';
  ctx.beginPath();
  ctx.moveTo(x,y-r*1.4);
  ctx.lineTo(x+r*.17,y-r*.17);ctx.lineTo(x+r,y);
  ctx.lineTo(x+r*.17,y+r*.17);ctx.lineTo(x,y+r*1.4);
  ctx.lineTo(x-r*.17,y+r*.17);ctx.lineTo(x-r,y);
  ctx.lineTo(x-r*.17,y-r*.17);ctx.closePath();ctx.fill();
}
function sprinkle(x,y,n) {
  if(still || !ctx) return;
  for(let i=0;i<n;i++){
    const a = rand(0,Math.PI*2), speed = rand(26,165);
    embers.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-58,life:rand(.72,1.6),r:rand(1.1,4.5)});
  }
  if (embers.length>96) embers.splice(0,embers.length-96);
}
function draw(now) {
  if (still || document.hidden || !ctx || viewer.open) {raf=0;return}
  raf = requestAnimationFrame(draw);
  if(now-last<1000/48) return;
  const dt = Math.min((now-last)*.001,.05);
  time += dt; last = now;
  ctx.clearRect(0,0,width,height);
  const near = now-pointer.seen<750;
  px += ((near ? wind.x : 0)-px)*dt*3.6;
  py += ((near ? wind.y : 0)-py)*dt*3.6;
  if (Math.abs(px)+Math.abs(py)>.03) {
    painting.style.setProperty('--x',px.toFixed(2)+'px');
    painting.style.setProperty('--y',py.toFixed(2)+'px');
  }
  ctx.globalCompositeOperation='lighter';
  for(const l of lamps){
    ctx.globalAlpha=.28+.11*Math.sin(time*2.1+l.phase)+.05*Math.sin(time*3.4+l.phase);
    ctx.drawImage(bloom,l.x+px-l.r,l.y+py-l.r,2*l.r,2*l.r);
  }
  ctx.globalCompositeOperation='source-over';
  for(const g of glints) {
    const a = Math.pow(.5+.5*Math.sin(g.phase+time*(.7+g.r/4)),4);
    if(a>.14) sparkle(g.x+px,g.y+py,g.r*a,a*.85);
  }
  ctx.fillStyle = '#fffdf2';
  for(const f of flakes) {
    const dx=f.x-pointer.x,dy=f.y-pointer.y;
    if (near && Math.abs(dx)<88 && Math.abs(dy)<88) {
      const force = Math.max(0,1-(dx*dx+dy*dy)/7700)*(.32+f.z);
      f.vx += (pointer.dx*1.4+dx*.62)*force*dt*6;
      f.vy += (pointer.dy*1.4+dy*.62)*force*dt*6;
    }
    f.vx *= 1-dt*2.34;f.vy *= 1-dt*2.34;
    f.y += dt*(11+f.z*34+f.vy);
    f.x += dt*(5+Math.sin(time*.78+f.phase)*(6+f.z*13)+f.vx);
    if(f.y>height+8){f.y=-6;f.x=rand(-6,width+6)}
    if(f.x>width+9) f.x=-8;
    if(f.x< -10) f.x=width+8;
    ctx.globalAlpha = (.29+f.z*.48)*(.82+.17*Math.cos(f.phase+time*1.7));
    ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill();
  }
  for (const p of embers) {
    p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=90*dt;
    sparkle(p.x,p.y,p.r*Math.min(1,p.life*2),Math.max(0,Math.min(.96,p.life)));
  }
  if(embers.length) embers=embers.filter(p=>p.life>0);
  pointer.dx*=.84;pointer.dy*=.84;
  ctx.globalAlpha = 1;
}
function runSky() {
  cancelAnimationFrame(raf);raf=0;
  if (ctx && !still && !document.hidden && !viewer.open) {
    last = performance.now();raf = requestAnimationFrame(draw);
  }
}
function setMotion(disabled) {
  still = disabled;
  root.classList.toggle('still', still);
  root.classList.toggle('motion-opt-in', !still && reduced.matches);
  motion.setAttribute('aria-pressed',String(!still));
  motion.title = still ? 'Start animation' : 'Pause animation';
  if (still) {
    for (const effect of animations) effect.finish();
    if(ctx) ctx.clearRect(0,0,width,height);
    painting.style.removeProperty('--x');painting.style.removeProperty('--y');
    embers = [];
  }
  runSky();
}
motion.onclick = () => setMotion(!still);
reduced.addEventListener('change',event => setMotion(event.matches));
window.addEventListener('resize',resize);
window.addEventListener('pointermove',e => {
  if(still || viewer.open) return;
  pointer.x=e.clientX;pointer.y=e.clientY;pointer.seen=performance.now();
  pointer.dx=Math.max(-35,Math.min(35,e.movementX));
  pointer.dy=Math.max(-35,Math.min(35,e.movementY));
  if(e.pointerType==='mouse'){
    wind.x=(.5-e.clientX/width)*Math.min(11,width*.014);
    wind.y=(.5-e.clientY/height)*Math.min(7,height*.014);
  }
},{passive:true});
$('.cover').addEventListener('pointerdown',e=>{
  if(!e.target.closest('button')) sprinkle(e.clientX,e.clientY,10);
});
document.addEventListener('visibilitychange',runSky);
resize();setMotion(still);

/* Pull a small copy of the actual print through the pocket, then match the
   full-size card to its on-screen position. No fixed screen coordinates. */
function showLetter() {
  body.dataset.scene = 'letter';
  back.hidden = false;
  back.querySelector('use').setAttribute('href','#undo');
  back.querySelector('span').textContent = 'Replay';
  back.setAttribute('aria-label','Replay the card');
}
async function openCard() {
  if(busy || body.dataset.scene !== 'cover') return;
  busy = true;
  startMusic();
  window.scrollTo(0,0);
  const spread = $('.inside .spread'), photo = $('.inside .portrait');
  const envelope = $('.envelope'), flap = $('.flap');
  const button = opener.getBoundingClientRect();

  let slip;
  try {
    body.classList.add('opening');
    letter.hidden = false;
    cover.inert = true;
    body.dataset.scene = 'opening';
    if (!still && envelope.animate) {
      const box = envelope.getBoundingClientRect();
      const target = spread.getBoundingClientRect();
      const small = getComputedStyle(spread).flexDirection.startsWith('column');
      const paperHeight = small ? $('.inside .picture-page').offsetHeight : target.height;
      const scale = Math.min(.9*box.width/target.width, .915*box.height/paperHeight);
      slip = spread.cloneNode(true);
      // The envelope's miniature stays decorative. Only the real letter owns the button.
      slip.querySelector('#seePhotos').remove();
      slip.classList.add('slip');
      slip.setAttribute('aria-hidden','true');
      slip.inert = true;
      slip.style.width = target.width+'px';
      slip.style.transform = 'scale('+scale+') translateX(-50%)';
      envelope.append(slip);
      sprinkle(box.left+box.width*.5,box.top+box.height*.56,45);
      play($('.occasion'),[{opacity:1},{opacity:0,transform:'translateY(-24px)'}],370,0,out,'forwards');
      play($('.open-label'),[{opacity:1},{opacity:0,transform:'translateY(10px)'}],200,0,out,'forwards');
      const fold = play(flap,[
        {transform:'rotateX(0deg)',zIndex:3},
        {transform:'rotateX(89deg)',zIndex:3,offset:.5},
        {transform:'rotateX(91deg)',zIndex:0,offset:.51},
        {transform:'rotateX(178deg)',zIndex:0}
      ],610,0,swing,'forwards');
      const fall = Math.max(button.height*.4, height*.17);
      play(envelope,[{transform:'translateY(0)'},{transform:'translateY('+fall+'px)'}],640,365,swing,'forwards');
      await Promise.all([fold,play(slip,[
        {transform:slip.style.transform},
        {transform:'translateY(-'+(box.height*1.09)+'px) '+slip.style.transform}
      ],625,380,swing,'forwards')]);
      const start = slip.getBoundingClientRect();
      slip.remove();
      const from = 'translate('+(start.left-target.left)+'px,'+(start.top-target.top)+'px) scale('+(start.width/target.width)+')';
      letter.style.visibility='visible';
      play(envelope,[{opacity:1},{opacity:0,transform:'translateY('+(height*.84)+'px)'}],490,0,swing);
      play(spread,[{transform:from},{transform:'none'}],765,0,settle);
      play(photo.querySelector('img'),[{transform:'scale(1.06)'},{transform:'scale(1)'}],1070,0,settle);
      if(small) play($('.inside .letter'),[{transform:'rotateX(-75deg)',opacity:0},{transform:'none',opacity:1}],670,100,out);
      rise($('.inside .year'),155);
      rise($('.inside h2'),245);
      rise($('.inside .message'),345);
      rise($('.inside .signoff'),490);
      rise($('#seePhotos'),540);
      await play($('.inside .portrait .expand'),[{opacity:0},{opacity:1}],330,450);
    }
  } finally {
    slip?.remove();
    cover.getAnimations({subtree:true}).forEach(a=>{if(a instanceof Animation && a.constructor === Animation) a.cancel()});
    cover.hidden = true;cover.inert = false;
    letter.hidden = false;
    letter.style.visibility='';
    body.classList.remove('opening');
    showLetter();
    $('.inside h2').focus({preventScroll:true});
    busy = false;
  }
}
opener.onclick = openCard;
function greet(){
  rise($('.star-line'),0,6);
  rise($('h1'),80,15);
  if (family) rise($('#recipient'),170,9);
  const delay = family ? 90 : 0;
  rise($('.sender'),170+delay,10);
  rise($('.occasion .year'),220+delay,9);
  rise(opener,270+delay,18);
}
function replay() {
  if (busy) return;
  stopMusic(true);
  body.dataset.scene = 'cover';
  letter.hidden = album.hidden = back.hidden = true;
  cover.hidden=false;
  window.scrollTo(0,0);
  greet();
  opener.focus({preventScroll:true});
}
function toLetter(){
  if(viewer.open) viewer.close();
  album.hidden=true;
  cover.hidden=true;
  letter.hidden=false;
  showLetter();
  window.scrollTo(0,albumScroll);
  $('#seePhotos').focus({preventScroll:true});
  rise(letter,0,9);
}
// The entire album gets one history entry, regardless of the photo count.
let leavingAlbum = null;
function leaveAlbum(destination) {
  if (leavingAlbum) return;
  if (history.state?.sheffieldAlbum) {
    leavingAlbum = destination;
    history.back();
  } else destination();
}
back.onclick = () => album.hidden ? replay() : leaveAlbum(toLetter);
$('.replay').onclick = () => leaveAlbum(replay);

const deck = $('.deck');
function buildPrints() {
  if(deck.childElementCount) return;
  photos.forEach(([key,title,alt,focus],i) => {
    const print = document.createElement('button');
    print.className = 'print' + (['year','blue'].includes(key) ? ' contain' : '');
    if(focus) print.style.setProperty('--focus',focus);
    const img = new Image();
    img.src = source(i);img.alt=alt;img.draggable=false;img.decoding='async';
    const caption = document.createElement('span');
    caption.className='caption';caption.textContent=title;
    print.append(img,caption,$('.inside .portrait .expand').cloneNode(true));
    print.onclick = () => {
      if(index===i) enlarge(i);
      else select(i);
    };
    deck.appendChild(print);
  });
}
function select(i) {
  index = wrap(i);
  const n = photos.length;
  for(const [j,print] of Array.from(deck.children).entries()){
    const slot = wrap(j-index+Math.floor(n/2))-Math.floor(n/2);
    print.dataset.slot=String(slot);
    print.tabIndex = slot===0 ? 0 : -1;
    print.setAttribute('aria-hidden',String(slot!==0));
    print.setAttribute('aria-label',(slot===0 ? 'Enlarge photo. ' : 'Show photo. ')+photos[j][1]+'. '+photos[j][2]);
    print.inert=Math.abs(slot)>1;
  }
  $('#count').textContent = (index+1)+' / '+n;
}
function showAlbum(photo) {
  if (viewer.open) viewer.close();
  buildPrints();
  select(photo);
  body.dataset.scene='album';
  cover.hidden=true;
  back.hidden=false;
  back.querySelector('use').setAttribute('href','#arrow');
  back.querySelector('span').textContent='Letter';
  back.setAttribute('aria-label','Back to letter');
  letter.hidden=true;
  album.hidden=false;
  window.scrollTo(0,0);
  $('.album h2').focus({preventScroll:true});
  rise($('.album-heading'),45);
  rise(deck,85,38);
  rise($('.album .turns'),210);
  rise($('.replay'),300);
}
$('#seePhotos').onclick = () => {
  if(busy || !album.hidden) return;
  albumScroll = window.scrollY;
  // Embedded previews must not navigate the containing page.
  if (window.top === window) {
    try {
      history.pushState({sheffieldAlbum:true}, '');
    } catch {
      // The on-card return control also works in restricted web views.
    }
  }
  showAlbum(1);
};
window.addEventListener('popstate', event => {
  const destination = leavingAlbum || toLetter;
  leavingAlbum = null;
  if (event.state?.sheffieldAlbum) showAlbum(index);
  else if (!album.hidden) destination();
});
if (history.state?.sheffieldAlbum) showAlbum(1);
else greet();
function showFull(i,direction=0) {
  zoomIndex=wrap(i);
  const img=$('.full-image img');
  img.alt=photos[zoomIndex][2];
  img.src=source(zoomIndex);
  $('#viewer .counter').textContent=photos[zoomIndex][1]+' · '+(zoomIndex+1)+' / '+photos.length;
  play(img,[{opacity:.25,transform:'translateX('+(direction*22)+'px) scale(.98)'},{opacity:1,transform:'none'}],310);
}
function enlarge(i) {
  viewer.showModal();
  runSky();
  showFull(i);
}
$('.portrait').onclick=()=>enlarge(0);
$('.dismiss').onclick=()=>viewer.close();
viewer.addEventListener('click',e=>{
  if(e.target === viewer || e.target === $('.full-image')) viewer.close();
});
viewer.addEventListener('close',()=>{
  if(body.dataset.scene==='album'){
    select(zoomIndex);
    deck.children[index].focus({preventScroll:true});
  }
  runSky();
});
function turn(delta){
  if(viewer.open) return showFull(zoomIndex+delta,delta);
  if(body.dataset.scene!=='album') return;
  const focusOnPrint=deck.contains(document.activeElement);
  select(index+delta);
  if(focusOnPrint) deck.children[index].focus({preventScroll:true});
}
document.querySelectorAll('.previous,.next').forEach(button=>{
  button.onclick=()=>turn(button.classList.contains('next')?1:-1);
});
document.addEventListener('keydown',e=>{
  if(e.altKey || e.metaKey || e.ctrlKey || busy) return;
  if((viewer.open || !album.hidden) && ['ArrowRight','ArrowLeft'].includes(e.key)){
    e.preventDefault();turn(e.key==='ArrowLeft'?-1:1);
  } else if(e.key==='Escape' && !viewer.open && !album.hidden) leaveAlbum(toLetter);
});

/* Track a single contact across the whole album, including the side prints.
   Touch events keep their starting target even when a print moves underneath. */
function swipes(surface) {
  const isAlbum = surface === album;
  const image = $('.full-image img');
  let drag = null;
  let suppressUntil = 0;

  function reset() {
    drag = null;
    surface.classList.remove('dragging');
    if (isAlbum) {
      deck.style.removeProperty('--drag');
      deck.style.removeProperty('--lean');
    } else image.style.removeProperty('transform');
  }
  function begin(id, point, time) {
    reset();
    suppressUntil = 0;
    drag = {id, x:point.clientX, y:point.clientY, time, active:false};
  }
  function move(point) {
    const dx = point.clientX-drag.x, dy = point.clientY-drag.y;
    if (!drag.active) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) return reset();
      drag.active = true;
      surface.classList.add('dragging');
    }
    if (still) return;
    if (isAlbum) {
      deck.style.setProperty('--drag', Math.max(-150,Math.min(150,dx*.75))+'px');
      deck.style.setProperty('--lean', Math.max(-9,Math.min(9,dx*.037))+'deg');
    } else image.style.transform = 'translateX('+dx*.55+'px)';
  }
  function finish(point,time) {
    // A quick flick may have no move events. Include the release position.
    const dx = point.clientX-drag.x, dy = point.clientY-drag.y;
    const distance = Math.abs(dx);
    const horizontal = distance > Math.abs(dy);
    const speed = distance / Math.max(1,time-drag.time);
    const threshold = Math.min(40, surface.clientWidth*.09);
    if (drag.active || (horizontal && distance >= 8)) suppressUntil = performance.now()+500;
    reset();
    if (horizontal && (distance >= threshold || (distance >= 16 && speed >= .35))) {
      turn(dx < 0 ? 1 : -1);
    }
  }
  // Ignore the compatibility click that can follow a swipe, never a new tap.
  surface.addEventListener('click', e => {
    if (e.detail && performance.now() < suppressUntil) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);

  // Native touch events take precedence on browsers that also send pointers.
  surface.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return reset();
    const touch = e.touches[0];
    begin('touch'+touch.identifier, touch, e.timeStamp);
  },{passive:true});
  surface.addEventListener('touchmove', e => {
    if (e.touches.length !== 1) return reset();
    const touch = e.touches[0];
    if (drag?.id !== 'touch'+touch.identifier) return;
    move(touch);
    if (drag?.active && e.cancelable) e.preventDefault();
  },{passive:false});
  surface.addEventListener('touchend', e => {
    for (const touch of e.changedTouches) {
      if (drag?.id === 'touch'+touch.identifier) finish(touch,e.timeStamp);
    }
  },{passive:true});
  surface.addEventListener('touchcancel', reset, {passive:true});

  surface.addEventListener('pointerdown', e => {
    if (!e.isPrimary) return reset();
    if (e.button !== 0) return;
    begin(e.pointerId, e, e.timeStamp);
    // Keep capture on the original target so its tap still opens the photo.
    if (e.isTrusted && e.pointerType === 'mouse' && e.target.setPointerCapture) {
      e.target.setPointerCapture(e.pointerId);
    }
  });
  surface.addEventListener('pointermove', e => {
    if (drag?.id === e.pointerId) move(e);
  });
  surface.addEventListener('pointerup', e => {
    if (drag?.id === e.pointerId) finish(e,e.timeStamp);
  });
  surface.addEventListener('pointercancel', e => {
    if (drag?.id === e.pointerId) reset();
  });
  window.addEventListener('blur', reset);
  viewer.addEventListener('close', reset);

  // A two-finger trackpad swipe sends a burst of horizontal wheel events.
  let last = -Infinity, total = 0, turned = false;
  surface.addEventListener('wheel', e => {
    if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    if (e.cancelable) e.preventDefault();
    if (e.timeStamp-last > 180) {
      total = 0;
      turned = false;
    }
    last = e.timeStamp;
    total += e.deltaX * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? surface.clientWidth : 1);
    if (!turned && Math.abs(total) >= 34) {
      turn(Math.sign(total));
      turned = true;
    }
  },{passive:false});
}
swipes(album);
swipes(viewer);
