// Original 16-bar swing tune. Render a single loop, folding the releases
// back into the first bar so a background tab never needs a note timer.
function scoreBuffer(ctx) {
  const rate = 24000, beat = 60/134;
  const bars = [
    [41, [57,60,64], [72,0,69,72,74,0,72,0]],
    [38, [57,60,65], [69,0,65,0,0,0,64,65]],
    [43, [58,62,65], [67,0,70,0,69,67,65,0]],
    [36, [58,60,64], [64,0,0,67,0,0,69,70]],
    [41, [57,60,64], [72,0,69,72,74,0,77,0]],
    [45, [55,61,64], [76,0,73,0,69,0,0,0]],
    [38, [57,60,65], [74,0,72,69,65,0,69,0]],
    [36, [58,60,64], [67,0,0,0,0,0,65,67]],
    [34, [53,57,62], [70,0,74,0,77,0,0,74]],
    [39, [55,58,61], [75,0,73,0,70,0,0,0]],
    [33, [55,57,60], [72,0,76,0,79,0,76,72]],
    [38, [54,57,60], [74,0,0,0,0,0,69,72]],
    [43, [58,62,65], [74,0,70,74,77,0,74,0]],
    [36, [58,60,64], [76,0,72,0,67,0,70,0]],
    [41, [57,60,64], [69,0,72,69,65,0,0,0]],
    [36, [58,60,64], [0,0,0,0,64,0,67,70]]
  ];
  const buffer = ctx.createBuffer(1,Math.round(bars.length*4*beat*rate),rate);
  const out = buffer.getChannelData(0);
  const cache = new Map();
  function sample(kind, midi) {
    const key = kind + midi;
    if (cache.has(key)) return cache.get(key);
    const length = {bell:.55, bass:.45, keys:.23, brush:.12, kick:.17, hat:.055}[kind];
    const pcm = new Float32Array(rate*length);
    const omega = 2*Math.PI*440*2**((midi-69)/12);
    const sin = Math.sin;
    let last = 0;
    for (let i=0;i<pcm.length;i++) {
      const t = i/rate, a = omega*t, u = t/length;
      const noise = Math.random()*2-1;
      let v;
      switch (kind) {
        case 'bell': v = sin(a)+.26*sin(2*a)*Math.exp(-14*t)+.17*sin(4.01*a)*Math.exp(-25*t); break;
        case 'bass': v = sin(a)+.42*sin(2*a)+.18*sin(3*a); break;
        case 'keys': v = sin(a)+.26*sin(2.002*a)+.07*sin(3*a); break;
        case 'brush': v = noise+.35*sin(t*1150); break;
        case 'kick': v = sin(t*315+5*(1-Math.exp(-50*t))); break;
        case 'hat': v = noise-last; break;
      }
      pcm[i] = v * Math.min(1,i/80) * (1-u)**3;
      last = noise;
    }
    cache.set(key,pcm);
    return pcm;
  }
  function add(kind,note,time,volume) {
    const data = sample(kind,note);
    const start = Math.round(rate*beat*time);
    for (let i=0;i<data.length;i++) out[(start+i)%out.length] += data[i]*volume;
  }
  bars.forEach(([root,chord,melody],bar) => {
    const t = bar*4;
    for (let i=0;i<4;i++) {
      if (i%2===0) {
        add('bass',root + (i ? 7 : 0),t+i,.23);
        add('kick',0,t+i,.16);
      } else {
        for (const n of chord) add('keys',n,t+i,.075);
        add('brush',0,t+i,.065);
      }
      add('hat',0,t+i+.59,.032);
    }
    melody.forEach((n,i) => {
      if (n) add('bell',n,t+(i>>1)+(i%2 ? .59 : 0),i%2 ? .12 : .16);
    });
  });
  return buffer;
}

const Sound = (() => {
  let paused = false;
  let ctx, music, effects, speech, main, tune, enabled = true;
  let latch;
  let current, talking = false, duckUntil = 0;
  const offlineFile = location.protocol === 'file:' && !window.WavData;
  const voiceURL = id => window.WavData?.[id] || window.IntroAudio?.[id] ||
    'voice/'+id+(window.IntroAudio ? '.mp3' : '.wav');
  const media = new Audio();
  const buffers = new Map();
  const tones = new Set();
  function bus(target, level) {
    const gain = ctx.createGain();
    gain.gain.value = level; gain.connect(target);
    return gain;
  }
  function mix() {
    if (!ctx) return;
    const t = ctx.currentTime, gain = music.gain;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(talking || t < duckUntil ? .135 : .37,t,.045);
    if (!talking && t < duckUntil) gain.setTargetAtTime(.37,duckUntil,.12);
  }
  // Called synchronously in a real input handler, including on iOS.
  function unlock() {
    if (!enabled) return;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -4; limiter.knee.value = 5;
        limiter.ratio.value = 10; limiter.attack.value = .002;
        limiter.connect(ctx.destination);
        main = bus(limiter,.9);
        music = bus(main,.12); effects = bus(main,.42); speech = bus(main,.88);
        latch = makeLatch();
        const silent = ctx.createBufferSource();
        silent.buffer = ctx.createBuffer(1,1,ctx.sampleRate);
        silent.connect(main); silent.start();
      }
      if (ctx.state!=='running') ctx.resume().catch(()=>{});
      if (!tune) {
        tune = ctx.createBufferSource();
        tune.buffer = scoreBuffer(ctx); tune.loop = true;
        tune.connect(music); tune.start(); mix();
      }
    } catch { /* Reading the captions remains possible without Web Audio. */ }
  }

  function tone(from, to, duration, volume, delay=0, type='sine') {
    if (!enabled || !ctx || document.hidden) return;
    const t = ctx.currentTime+delay;
    const osc = ctx.createOscillator(), env = bus(effects,0);
    tones.add(osc);
    osc.type = type;
    osc.frequency.setValueAtTime(from,t);
    osc.frequency.exponentialRampToValueAtTime(to,t+duration);
    env.gain.linearRampToValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(volume,t+.004);
    env.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(env); osc.start(t); osc.stop(t+duration+.01);
    osc.onended = () => { tones.delete(osc); osc.disconnect(); env.disconnect(); };
  }
  function tick() {tone(940,490,.042,.105); tone(1780,1400,.028,.046)}
  // One short latch sound: metal contact, a low slam, then a lighter catch.
  // Synthesize once, independently of the reel's random number generator.
  function makeLatch() {
    const rate=ctx.sampleRate;
    const buffer=ctx.createBuffer(1,Math.round(.112*rate),rate);
    const pcm=buffer.getChannelData(0);
    const tau=2*Math.PI;
    let seed=23, prev=0, grit=0;
    for (let i=0;i<pcm.length;i++) {
      const t=i/rate;
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const noise=seed/2147483648-1;
      const edge=noise-prev;
      prev=noise;
      grit+=.42*(noise-grit);
      const body=.54*Math.sin(tau*(106*t+1.65*(1-Math.exp(-152*t))))*Math.exp(-52*t);
      const contact=(.35*edge+.42*grit)*Math.exp(-155*t);
      const plate=(.14*Math.sin(tau*1178*t)+.08*Math.sin(tau*2724*t))*Math.exp(-69*t);
      const u=t-.029;
      const catchSound=u<0 ? 0 :
        (.54*grit+.22*edge)*Math.exp(-92*u)+
        (.15*Math.sin(tau*461*u)+.1*Math.sin(tau*1835*u)+.07*Math.sin(tau*3233*u))*Math.exp(-43*u);
      pcm[i]=(body+contact+plate+catchSound)*Math.min(1,(.112-t)*500);
    }
    return buffer;
  }
  function clack() {
    if (!enabled || !ctx || document.hidden || paused) return;
    const node=ctx.createBufferSource();
    node.buffer=latch;
    node.connect(effects);
    tones.add(node);
    node.onended=()=>{ tones.delete(node); node.disconnect(); };
    node.start();
  }
  function jingle(hit, final=false) {
    if (!ctx || !enabled) return;
    duckUntil = ctx.currentTime + .74; mix();
    if (final) {
      tone(280,80,.095,.48,0,'triangle');
      tone(1600,620,.066,.28);
    }
    if (hit || final) {
      const notes = final ? [523,659,784,1047,1319,1568] : [659,880,1109,1319];
      notes.forEach((hz,i) => {
        tone(hz,hz,.36,.34,.03+.077*i,'triangle');
        tone(hz*2,hz*2,.21,.075,.03+.077*i);
      });
    } else {
      tone(523,405,.18,.4,.026,'triangle');
      tone(370,211,.27,.42,.17,'triangle');
      tone(440,830,.105,.21,.39);
    }
  }
  function load(id) {
    if (!buffers.has(id)) {
      const url = voiceURL(id);
      buffers.set(id,fetch(url).then(r => {
        if (!r.ok) throw Error('missing voice');
        return r.arrayBuffer();
      }).then(bytes => ctx.decodeAudioData(bytes)).catch(() => {
        buffers.delete(id);
        return null;
      }));
    }
    return buffers.get(id);
  }
  const waiting = new Set();
  let inFlight = 0;
  function pump() {
    while (enabled && inFlight<2 && waiting.size) {
      const id = waiting.values().next().value;
      waiting.delete(id);
      if (buffers.has(id)) continue;
      inFlight++;
      load(id).finally(()=>{ inFlight--; pump(); });
    }
  }
  function preload(ids) {
    if (!ctx || offlineFile || !enabled) return;
    for (const id of ids) if (!CaptionOnly.includes(id) && !buffers.has(id)) waiting.add(id);
    pump();
  }
  function stopLine() {
    if (current) {
      const {source} = current;
      current = null;
      if (source === media) {
        media.onended = media.onerror = null;
        media.pause();
      } else if (source) {
        source.onended = null; source.stop(); source.disconnect();
      }
    }
    talking = false; mix();
  }
  function speak(id, done) {
    stopLine();
    const line = current = {id, source:null, elapsed:0, limit:0};
    const reading = Math.max(1450, 620 + Lines[id].length*132);
    const finish = () => {
      if (current !== line) return;
      if (document.hidden || paused) { line.pending = true; return; }
      stopLine(); done();
    };
    line.finish = finish;
    const fallback = () => {
      if (current !== line) return;
      line.limit = Math.max(reading, line.elapsed+220);
    };
    if (!enabled || !ctx || CaptionOnly.includes(id)) {fallback(); return}
    talking = true; mix();
    if (offlineFile) {
      // Local file origins usually disallow fetch. Reuse one HTMLAudioElement.
      line.source = media;
      media.src = voiceURL(id);
      media.volume = .82;
      media.onended = finish;
      media.onerror = fallback;
      media.play().catch(fallback);
    } else {
      load(id).then(buffer => {
        if (line !== current || line.limit) return;
        if (!buffer) {fallback(); return}
        const node = line.source = ctx.createBufferSource();
        node.buffer = buffer; node.connect(speech); node.onended = finish;
        node.start();
      }).catch(fallback);
    }
  }
  // Use the same guarded completion path as natural playback, even during decode.
  function skipLine() {
    if (current && !paused && !document.hidden) current.finish();
  }
  function update(ms) {
    const line = current;
    if (!line) return;
    line.elapsed += ms;
    if (line.limit) {
      if (line.elapsed >= line.limit) line.finish();
    } else if (line.elapsed > 1500 && (!line.source ||
        (line.source===media ? media.currentTime===0 : ctx.state!=='running'))) {
      stopLine(); current = line; line.source = null;
      line.limit = Math.max(1700,620 + Lines[line.id].length*132);
    } else if (line.elapsed > 10000) line.finish();
  }
  function toggle(started) {
    enabled = !enabled;
    if (enabled && started) unlock();
    if (ctx) main.gain.setTargetAtTime(enabled ? .9 : 0,ctx.currentTime,.012);
    media.muted = !enabled;
    if (!enabled) { waiting.clear(); for (const osc of tones) osc.stop(); }
    return enabled;
  }
  function pause(hidden) {
    paused = hidden;
    if (hidden) {
      if (ctx) ctx.suspend().catch(()=>{});
      if (current?.source===media) media.pause();
    } else {
      if (ctx) ctx.resume().catch(()=>{});
      if (current?.pending) current.finish();
      else if (current?.source===media) media.play().catch(()=>{});
    }
  }
  function reset() {
    waiting.clear();
    stopLine();
    for (const osc of tones) osc.stop();
    duckUntil = 0; mix();
  }
  return {unlock, preload, tick, clack, jingle, stopLine, skipLine, speak, update, toggle, pause, reset};
})();
