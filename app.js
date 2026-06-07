const $ = (id) => document.getElementById(id);
const state = {
  bpm: 120,
  num: 4,
  den: 4,
  subdivision: 16,
  steps: 16,
  pos: 0,
  playing: false,
  interval: null,
  audioReady: false,
  ctx: null,
  masterGain: null,
  riff: []
};
const values = ['-', 'x', 'X', 'g', 'U'];
const el = {
  bpm: $('bpm'), num: $('num'), den: $('den'), subdivision: $('subdivision'), steps: $('steps'),
  beatLabels: $('beatLabels'), riffGrid: $('riffGrid'), gridInfo: $('gridInfo'), readout: $('readout'), patternText: $('patternText'),
  playBtn: $('playBtn'), stepBtn: $('stepBtn'), resetBtn: $('resetBtn'), clearBtn: $('clearBtn'), tapBtn: $('tapBtn'), audioBtn: $('audioBtn'),
  applyTextBtn: $('applyTextBtn'), copyBtn: $('copyBtn'), orbit: $('orbit')
};

function calcStepsFromMeter(){
  const n = Math.max(1, parseInt(el.num.value || 4, 10));
  const d = Math.max(1, parseInt(el.den.value || 4, 10));
  const sub = Math.max(1, parseInt(el.subdivision.value || 16, 10));
  return Math.max(1, Math.round(n * (sub / d)));
}
function syncFromInputs(resetRiff=false){
  state.bpm = clamp(parseInt(el.bpm.value || 120,10),30,260);
  state.num = clamp(parseInt(el.num.value || 4,10),1,32);
  state.den = clamp(parseInt(el.den.value || 4,10),1,32);
  state.subdivision = clamp(parseInt(el.subdivision.value || 16,10),4,32);
  const suggested = calcStepsFromMeter();
  if(resetRiff) el.steps.value = suggested;
  state.steps = clamp(parseInt(el.steps.value || suggested,10),1,128);
  while(state.riff.length < state.steps) state.riff.push('-');
  state.riff = state.riff.slice(0,state.steps);
  state.pos %= state.steps;
  render();
}
function clamp(n,min,max){ return Math.max(min,Math.min(max,n)); }
function labelForStep(i){
  const sub = state.subdivision;
  if(sub === 16){
    const beat = Math.floor(i/4)+1; const slot = ['1','e','&','a'][i%4]; return i%4===0 ? String(beat) : slot;
  }
  if(sub === 8){ const beat = Math.floor(i/2)+1; return i%2===0 ? String(beat) : '&'; }
  if(sub === 4){ return String(i+1); }
  if(sub === 32){ const beat = Math.floor(i/8)+1; const lab = ['1','i','e','i','&','i','a','i'][i%8]; return i%8===0 ? String(beat) : lab; }
  return String(i+1);
}
function isBeat(i){ return i % Math.max(1, state.subdivision/4) === 0; }
function render(){
  const cols = `repeat(${state.steps}, minmax(27px, 1fr))`;
  el.beatLabels.style.gridTemplateColumns = cols;
  el.riffGrid.style.gridTemplateColumns = cols;
  el.beatLabels.innerHTML = '';
  el.riffGrid.innerHTML = '';
  for(let i=0;i<state.steps;i++){
    const lab = document.createElement('div'); lab.textContent = labelForStep(i); if(isBeat(i)) lab.className='strong'; el.beatLabels.appendChild(lab);
    const cell = document.createElement('button'); cell.className = 'cell' + (isBeat(i)?' beat':'') + (i===state.pos?' current':'');
    cell.dataset.index = i; cell.dataset.val = state.riff[i]; cell.textContent = state.riff[i];
    cell.title = `Step ${i+1}`;
    cell.addEventListener('click', () => { cycleCell(i); });
    el.riffGrid.appendChild(cell);
  }
  el.gridInfo.textContent = `${state.num}/${state.den} · ${state.steps} step · ${state.subdivision}th grid`;
  el.readout.textContent = state.riff.join(' ');
  el.patternText.value = state.riff.join(' ');
  drawOrbit();
}
function cycleCell(i){ const idx = values.indexOf(state.riff[i]); state.riff[i] = values[(idx+1)%values.length]; render(); playHit(state.riff[i], true); }
function ensureAudio(){
  if(state.audioReady) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if(!AC){ alert('Audio non supportato su questo browser.'); return; }
  state.ctx = new AC(); state.masterGain = state.ctx.createGain(); state.masterGain.gain.value = 0.22; state.masterGain.connect(state.ctx.destination); state.audioReady = true;
  el.audioBtn.textContent = 'Audio attivo';
}
function beep(freq=440, dur=0.045, gain=0.5, type='square'){
  if(!state.audioReady) return;
  const t = state.ctx.currentTime;
  const osc = state.ctx.createOscillator(); const g = state.ctx.createGain();
  osc.type = type; osc.frequency.value = freq; g.gain.setValueAtTime(gain,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
  osc.connect(g); g.connect(state.masterGain); osc.start(t); osc.stop(t+dur+0.02);
}
function playHit(v, preview=false){
  if(!state.audioReady) return;
  if(v==='X') beep(118,0.07,.9,'sawtooth');
  else if(v==='x') beep(92,0.045,.62,'square');
  else if(v==='g') beep(210,0.025,.32,'triangle');
  else if(v==='U') beep(155,0.04,.48,'triangle');
  else if(preview) beep(520,0.018,.18,'sine');
}
function beatClick(){ if(isBeat(state.pos)) beep(state.pos===0?880:660,0.025,.23,'sine'); }
function tick(){ beatClick(); playHit(state.riff[state.pos]); state.pos = (state.pos+1)%state.steps; render(); }
function step(){ tick(); }
function start(){ ensureAudio(); if(!state.audioReady) return; if(state.ctx.state === 'suspended') state.ctx.resume(); stop(false); state.playing = true; el.playBtn.textContent='Stop'; const stepMs = (60000/state.bpm) * (4/state.subdivision); state.interval = setInterval(tick, stepMs); }
function stop(renderNow=true){ state.playing=false; clearInterval(state.interval); state.interval=null; el.playBtn.textContent='Play'; if(renderNow) render(); }
function reset(){ state.pos=0; render(); }
function clearRiff(){ state.riff = Array(state.steps).fill('-'); reset(); }
function applyPreset(name){
  syncFromInputs(false);
  const r = Array(state.steps).fill('-');
  const put = (arr) => arr.forEach(i => { if(i>=0 && i<r.length) r[i]='X'; });
  if(name==='straight') for(let i=0;i<r.length;i+=2) r[i]='x', r[0]='X';
  if(name==='332') put([0,3,6,8,11,14]);
  if(name==='621') put([0,6,8,9,15]);
  if(name==='mesh') put([0,5,11,14]);
  if(name==='morse') { [0,2,6,10,12,15].forEach((i,k)=>{ if(i<r.length) r[i]=k%2?'x':'X'; }); }
  state.riff = r; reset();
}
function parseText(){
  const txt = el.patternText.value.trim();
  if(!txt) return;
  const tokens = txt.split(/\s+/).map(t => t.toUpperCase()==='X'?'X':t.toLowerCase());
  const clean = tokens.map(t => values.includes(t) ? t : '-');
  state.steps = clamp(clean.length,1,128); el.steps.value = state.steps; state.riff = clean; state.pos=0; render();
}
function copyText(){ navigator.clipboard?.writeText(state.riff.join(' ')); el.copyBtn.textContent='Copiato'; setTimeout(()=>el.copyBtn.textContent='Copia riff',900); }
let taps=[];
function tapTempo(){
  const now = performance.now(); taps = taps.filter(t => now-t < 2500); taps.push(now);
  if(taps.length>=2){ const diffs=[]; for(let i=1;i<taps.length;i++) diffs.push(taps[i]-taps[i-1]); const avg = diffs.reduce((a,b)=>a+b,0)/diffs.length; const bpm = Math.round(60000/avg); el.bpm.value = clamp(bpm,30,260); syncFromInputs(false); }
}
function drawOrbit(){
  const c = el.orbit, ctx = c.getContext('2d'), w=c.width, h=c.height; ctx.clearRect(0,0,w,h);
  const cx=w/2, cy=h/2, r=Math.min(w,h)*.36;
  ctx.lineWidth=2; ctx.strokeStyle='rgba(255,255,255,.15)'; ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.stroke();
  for(let i=0;i<state.steps;i++){
    const a = -Math.PI/2 + (i/state.steps)*Math.PI*2; const x=cx+Math.cos(a)*r; const y=cy+Math.sin(a)*r;
    ctx.fillStyle = isBeat(i)?'rgba(50,230,255,.75)':'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(x,y,isBeat(i)?5:3,0,Math.PI*2); ctx.fill();
    const v=state.riff[i]; if(v!=='-'){
      ctx.fillStyle = v==='X'?'#ff3d8b':v==='x'?'#32e6ff':v==='g'?'#ffd166':'#b6ff4a';
      ctx.beginPath(); ctx.arc(x,y,v==='X'?12:9,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#05050b'; ctx.font='bold 13px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(v,x,y+0.5);
    }
    if(i===state.pos){ ctx.strokeStyle='#b6ff4a'; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(x,y,17,0,Math.PI*2); ctx.stroke(); }
  }
  ctx.fillStyle='rgba(255,255,255,.82)'; ctx.font='900 26px system-ui'; ctx.textAlign='center'; ctx.fillText(`${state.num}/${state.den}`,cx,cy-6);
  ctx.fillStyle='rgba(255,255,255,.48)'; ctx.font='700 14px system-ui'; ctx.fillText(`${state.bpm} BPM · step ${state.pos+1}/${state.steps}`,cx,cy+22);
}

['bpm','num','den','subdivision'].forEach(id => el[id].addEventListener('change',()=>syncFromInputs(id!=='bpm')));
el.steps.addEventListener('change',()=>syncFromInputs(false));
el.audioBtn.addEventListener('click',ensureAudio); el.playBtn.addEventListener('click',()=> state.playing ? stop() : start()); el.stepBtn.addEventListener('click',step); el.resetBtn.addEventListener('click',reset); el.clearBtn.addEventListener('click',clearRiff); el.tapBtn.addEventListener('click',tapTempo); el.applyTextBtn.addEventListener('click',parseText); el.copyBtn.addEventListener('click',copyText);
document.querySelectorAll('[data-preset]').forEach(b=>b.addEventListener('click',()=>applyPreset(b.dataset.preset)));
if('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
syncFromInputs(true); applyPreset('straight');
