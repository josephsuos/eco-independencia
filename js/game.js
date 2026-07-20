(() => {
  const $ = (id) => document.getElementById(id);
  const demoDni = { '12345678':'H', '87654321':'M', '11111111':'H', '22222222':'M' };
  const canvas = $('gameCanvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const assets = {};
  const imageList = {
    bg:'assets/sprites/background_plaza.png', playerH:'assets/sprites/player_h.png', playerM:'assets/sprites/player_m.png',
    enemy:'assets/sprites/enemy_rumor.png', scroll:'assets/sprites/scroll.png', orb:'assets/sprites/echo_orb.png', mic:'assets/sprites/microphone.png'
  };
  for (const [k,src] of Object.entries(imageList)) { const img = new Image(); img.src = src; assets[k]=img; }

  const state = {
    started:false, dni:'---', gender:'H', score:0, life:3, t:0, shake:0, lastText:'', scrolls:[], particles:[], orbs:[],
    player:{x:105,y:390,w:72,h:90,speed:4}, enemy:{x:760,y:400,w:72,h:72,speed:1.2,stun:0}, keys:{}, music:false, audio:null
  };
  function resetScrolls(){ state.scrolls = [{x:260,y:395,got:false},{x:505,y:355,got:false},{x:700,y:410,got:false}]; }
  resetScrolls();

  function lookupGender(){
    const dni = $('dniInput').value.trim();
    if (!/^\d{8}$/.test(dni)) { alert('Ingresa un DNI de 8 dígitos para la demostración.'); return false; }
    const saved = localStorage.getItem('dni_gender_'+dni);
    const gender = demoDni[dni] || saved || $('genderSelect').value;
    $('genderSelect').value = gender;
    localStorage.setItem('dni_gender_'+dni, gender);
    pulse('DNI validado: género '+gender);
    return true;
  }

  function startGame(){
    if (!lookupGender()) return;
    state.dni = $('dniInput').value.trim(); state.gender = $('genderSelect').value; state.started=true;
    $('dniHud').textContent = state.dni; $('genderHud').textContent = state.gender === 'H' ? 'H - Hombre' : 'M - Mujer';
    $('scoreHud').textContent = state.score; $('lifeHud').textContent = state.life;
    $('startScreen').classList.remove('active'); $('gameScreen').classList.add('active');
    requestAnimationFrame(loop);
  }

  function pulse(message){
    $('transcript') && ($('transcript').textContent = message);
    state.particles.push(...Array.from({length:18},()=>({x:480,y:260,vx:(Math.random()-.5)*6,vy:(Math.random()-.5)*6,life:45}))); beep(660,.08,'sine');
  }
  function beep(freq=440,time=.1,type='square'){
    try{
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      state.audio = state.audio || new AudioContext(); const o=state.audio.createOscillator(); const g=state.audio.createGain();
      o.frequency.value=freq; o.type=type; g.gain.value=.055; o.connect(g); g.connect(state.audio.destination); o.start(); o.stop(state.audio.currentTime+time);
    }catch(e){}
  }
  function say(text){
    if(!text) return; state.lastText=text; $('transcript').textContent = text;
    state.score += Math.min(30, 5 + Math.floor(text.length/3)); $('scoreHud').textContent=state.score;
    state.enemy.stun=120; state.shake=10; state.orbs.push({x:state.player.x+36,y:state.player.y-10,life:90});
    state.particles.push(...Array.from({length:34},()=>({x:state.player.x+40,y:state.player.y+20,vx:(Math.random()-.5)*7,vy:(Math.random()-.8)*7,life:55})));
    beep(880,.1,'sine'); beep(1320,.06,'triangle');
    if ('speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(text); utter.lang='es-PE'; utter.rate= state.gender==='H' ? .92 : 1.03; utter.pitch= state.gender==='H' ? .72 : 1.22;
      const voices = speechSynthesis.getVoices();
      const es = voices.filter(v => /es/i.test(v.lang));
      utter.voice = es.find(v => state.gender==='H' ? /male|hombre|pablo|jorge|diego|carlos/i.test(v.name) : /female|mujer|maria|paulina|monica|laura/i.test(v.name)) || es[0] || null;
      speechSynthesis.cancel(); speechSynthesis.speak(utter);
    }
  }
  function listen(){
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if(!SR){ alert('Este navegador no soporta SpeechRecognition. Usa Chrome/Edge o prueba con texto manual.'); return; }
    const rec = new SR(); rec.lang='es-PE'; rec.interimResults=false; rec.maxAlternatives=1;
    $('transcript').textContent='Escuchando...'; beep(520,.08,'sine');
    rec.onresult = (e) => say(e.results[0][0].transcript);
    rec.onerror = () => { $('transcript').textContent='No se pudo reconocer la voz. Usa texto manual para la sustentación.'; beep(180,.1,'sawtooth'); };
    rec.start();
  }
  function rects(a,b){ return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y; }
  function update(){
    state.t++;
    const p=state.player, e=state.enemy;
    if(state.keys['ArrowLeft']||state.keys['a']) p.x-=p.speed;
    if(state.keys['ArrowRight']||state.keys['d']) p.x+=p.speed;
    if(state.keys['ArrowUp']||state.keys['w']) p.y-=p.speed;
    if(state.keys['ArrowDown']||state.keys['s']) p.y+=p.speed;
    p.x=Math.max(20,Math.min(canvas.width-p.w-20,p.x)); p.y=Math.max(310,Math.min(canvas.height-p.h-18,p.y));
    if(e.stun>0) e.stun--; else { const dx=p.x-e.x, dy=p.y-e.y, len=Math.hypot(dx,dy)||1; e.x += dx/len*e.speed; e.y += dy/len*e.speed; }
    for(const s of state.scrolls){ if(!s.got && rects(p,{x:s.x,y:s.y,w:46,h:46})){ s.got=true; state.score+=40; $('scoreHud').textContent=state.score; beep(760,.08,'triangle'); }}
    if(rects(p,e) && e.stun===0){ state.life--; $('lifeHud').textContent=state.life; e.stun=90; state.shake=14; beep(120,.18,'sawtooth'); if(state.life<=0){ state.life=3; state.score=0; p.x=105;p.y=390;e.x=760;e.y=400; resetScrolls(); $('lifeHud').textContent=3; $('scoreHud').textContent=0; say('La memoria se recupera. Intenta otra vez.'); }}
    state.particles = state.particles.filter(q => --q.life>0).map(q => (q.x+=q.vx, q.y+=q.vy, q.vy+=.08, q));
    state.orbs = state.orbs.filter(o => --o.life>0).map(o => (o.y-=.4, o));
    if(state.shake>0) state.shake--;
  }
  function draw(){
    ctx.save();
    if(state.shake){ ctx.translate((Math.random()-.5)*state.shake,(Math.random()-.5)*state.shake); }
    ctx.drawImage(assets.bg,0,0,canvas.width,canvas.height);
    ctx.fillStyle='rgba(10,8,15,.32)'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='rgba(255,209,102,.18)'; ctx.fillRect(0,480,canvas.width,60);
    // mission banner
    ctx.fillStyle='rgba(12,10,20,.82)'; ctx.fillRect(22,22,520,74); ctx.strokeStyle='#ffd166'; ctx.lineWidth=3; ctx.strokeRect(22,22,520,74);
    ctx.fillStyle='#fff1c6'; ctx.font='bold 22px monospace'; ctx.fillText('Recolecta pergaminos y pronuncia tu proclama',42,54);
    ctx.font='16px monospace'; ctx.fillText('Efecto: el eco aturde al Rumor Oscuro.',42,78);
    for(const s of state.scrolls){ if(!s.got) { ctx.drawImage(assets.scroll,s.x,s.y,52,52); }}
    for(const o of state.orbs){ ctx.globalAlpha=Math.max(0,o.life/90); ctx.drawImage(assets.orb,o.x,o.y,58,58); ctx.globalAlpha=1; }
    const img = state.gender==='H' ? assets.playerH : assets.playerM;
    ctx.drawImage(img,state.player.x,state.player.y,state.player.w,state.player.h);
    ctx.globalAlpha = state.enemy.stun>0 && state.t%10<5 ? .45 : 1;
    ctx.drawImage(assets.enemy,state.enemy.x,state.enemy.y,state.enemy.w,state.enemy.h); ctx.globalAlpha=1;
    for(const q of state.particles){ ctx.globalAlpha=Math.max(0,q.life/55); ctx.fillStyle=q.life%2?'#5dd9ff':'#ffd166'; ctx.fillRect(q.x,q.y,5,5); ctx.globalAlpha=1; }
    if(state.scrolls.every(s=>s.got)) { ctx.fillStyle='rgba(255,209,102,.88)'; ctx.fillRect(265,115,430,70); ctx.fillStyle='#15121d'; ctx.font='bold 24px monospace'; ctx.fillText('¡Pergaminos completos! Habla al micrófono.',287,158); }
    ctx.restore();
  }
  function loop(){ update(); draw(); requestAnimationFrame(loop); }

  $('lookupBtn').addEventListener('click', lookupGender);
  $('startBtn').addEventListener('click', startGame);
  $('helpBtn').addEventListener('click', ()=>$('helpModal').classList.remove('hidden'));
  $('closeHelp').addEventListener('click', ()=>$('helpModal').classList.add('hidden'));
  $('listenBtn').addEventListener('click', listen);
  $('repeatBtn').addEventListener('click', () => say(state.lastText || 'Viva la libertad del Perú'));
  $('manualBtn').addEventListener('click', () => say($('manualText').value.trim() || 'Viva la independencia del Perú'));
  $('musicBtn').addEventListener('click', ()=>{ state.music=!state.music; beep(state.music?330:180,.2,state.music?'triangle':'sawtooth'); });
  window.addEventListener('keydown', e => state.keys[e.key]=true);
  window.addEventListener('keyup', e => state.keys[e.key]=false);
  if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged=()=>{};

  const params = new URLSearchParams(location.search);
  if(params.get('demo') === 'game' || params.get('demo') === 'voice') {
    $('dniInput').value = params.get('demo') === 'voice' ? '87654321' : '12345678'; $('genderSelect').value = params.get('demo') === 'voice' ? 'M' : 'H';
    startGame();
    if(params.get('demo') === 'voice') setTimeout(()=>say('Viva la memoria histórica del Perú'),500);
  }
})();
