(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const game = $('game'), start = $('start'), action = $('action'), sound = $('sound');
  const strip = $('strip'), verdict = $('verdict'), speech = $('speech');
  const {laws} = Rules;
  const spacing = 82;
  const chatter=Chatter.create();
  let answers = [], index = 0, phase = 'ready', reel, since = 0, rendered = null;
  let brake;
  let lastFrame = performance.now(), hiddenAt = null, lastStop = -Infinity, summaryAt = -Infinity;
  const privacy = $('privacy');
  $('privacyOpen').addEventListener('click',()=>{
    privacy.showModal();
    syncPause();
  });
  privacy.addEventListener('close',syncPause);
  const params = new URLSearchParams(location.search);
  const delay = $('delay');
  let interval = Rules.step;
  function setSpeed(ms) {
    delay.value = ms;
    // Keep the slider as the starting speed, including across retries.
    const next = Rules.roundStep(Rules.result(answers).score, delay.valueAsNumber);
    if (phase==='spinning') {
      // Preserve the current fraction of the reel when the speed changes.
      const now = hiddenAt ?? performance.now();
      since = now - (now-since)*next/interval;
    }
    interval = next;
    game.style.setProperty('--step',interval+'ms');
    $('interval').value = (interval/1000).toFixed(2)+' 秒';
    delay.setAttribute('aria-valuetext', $('interval').value);
  }
  const requested = Number(params.get('step'));
  game.classList.toggle('debug',params.has('debug') || params.has('step'));
  setSpeed(Number.isFinite(requested) && requested>0 ? requested : Rules.step);
  delay.addEventListener('input',()=>setSpeed(delay.valueAsNumber));
  $('resetSpeed').addEventListener('click',e=>{
    setSpeed(Rules.step);
    e.currentTarget.blur();
  });
  const views = Array.from({length:5}, (_,i) => {
    const row = document.createElement('div');
    row.className = 'word' + (i===2 ? ' selected' : '');
    row.style.top = ((i-2.5)*spacing)+'px';
    row.style.height = spacing+'px';
    strip.append(row);
    return row;
  });
  for (const rail of document.querySelectorAll('.lights')) {
    for (let i=0;i<13;i++) rail.append(document.createElement('i'));
  }
  const portraits = {};
  for (const role of ['detective','librarian']) {
    portraits[role] = Array.from({length:6}, (_,i) => {
      const img = new Image();
      if (i>1) img.fetchPriority = 'low';
      img.src = window.FaceData?.[role+'-'+i] || 'assets/faces/'+role+'-'+i+'.webp';
      return img;
    });
  }
  function faces(d,l) {
    $('detective').src = portraits.detective[d].src;
    $('librarian').src = portraits.librarian[l].src;
  }
  function setPhase(name) {
    game.dataset.state = phase = name;
    start.hidden = name!=='ready';
    action.hidden = name==='ready';
    action.disabled = name==='opening' || name==='intro' || name==='braking';
    $('summary').hidden = name!=='summary';
    $('machine').hidden = name==='summary';
    // Preserve the red STOP cap through its short downstroke, even on an exact stop.
    if (name==='reveal' && performance.now()-lastStop<90) return;
    updateAction(name);
  }
  function updateAction(name) {
    if (name==='spinning' || action.disabled) {
      action.className = 'key stop';
      action.textContent = 'STOP';
    } else if (!action.hidden) {
      action.className = 'key next';
      const label = name==='summary' ? 'もう一度' : index===4 ? '結果を見る' : '次へ';
      action.innerHTML = label + '<svg aria-hidden="true"><use href="#arrow"/></svg>';
    }
  }
  function progress() {
    $('round').innerHTML = '第<b>'+(index+1)+'</b>法則';
    $('markers').replaceChildren(...laws.map((q,i) => {
      const marker = document.createElement('li');
      marker.className = answers[i] ? (answers[i].correct ? 'hit' : 'miss') : i===index ? 'current' : '';
      marker.setAttribute('aria-label', '第'+(i+1)+'法則 '+(answers[i] ? (answers[i].correct?'正解':'不正解'):'未回答'));
      return marker;
    }));
  }
  // Draw the tails as part of the outline, with no seam inside the bubble.
  function bubble(speaker) {
    $('hosts').dataset.speaker = speaker;
    const left = speaker==='librarian' ? '' : 'V66 L-16 60 L1.25 49';
    const right = speaker==='detective' ? '' : 'V49 L216 60 L198.75 66';
    $('outline').setAttribute('d', 'M25 1.25 H175 Q198.75 1.25 198.75 25 ' +
      right + ' V81 Q198.75 104.75 175 104.75 H25 Q1.25 104.75 1.25 81 ' +
      left + ' V25 Q1.25 1.25 25 1.25 Z');
  }
  function say(id, after, expression) {
    const who = id.split('_')[0];
    const left = who==='detective';
    bubble(who);
    Captions.render(speech,id,true);
    if (phase==='spinning') {
      faces(left ? expression : 2, left ? 0 : expression);
    } else if (phase==='summary' && id.endsWith('_result_0')) {
      faces(left ? 5 : 0, left ? 0 : 5);
    } else if (phase==='reveal' || phase==='summary') {
      const good = phase==='summary' ? Rules.result(answers).score>=4 : answers[index].correct;
      faces(good ? 5 : left ? 1 : 4, good ? (left ? 0 : 5) : (left ? 2 : 1));
    } else faces(left ? 0 : 2, left ? 0 : 1);
    Sound.speak(id,after);
  }
  function exchange(key, after=()=>{}) {
    say('detective_'+key,() => say('librarian_'+key, after));
    Sound.preload(['librarian_'+key]);
  }
  function phrase(id, text) {
    const el = $(id);
    el.textContent = text;
    el.style.fontSize = Math.min(30, Math.floor(309/text.length))+'px';
  }
  function draw(position, locked=false, offset=position.offset) {
    if (rendered !== position.index) {
      if (rendered!==null && !locked) Sound.tick();
      rendered = position.index;
      views.forEach((view,i) => {
        const choice = position.row(i-2);
        view.textContent = choice.word;
        view.dataset.id = choice.id;
      });
    }
    strip.style.transform = 'translate3d(0,'+(offset*spacing)+'px,0)';
  }
  function clearResult() {
    chatter.cancel(); Sound.reset(); Art.clear();
    game.classList.remove('impact');
    delete game.dataset.hit;
    verdict.replaceChildren(); $('stamp').replaceChildren();
    $('machine').removeAttribute('aria-label');
  }
  function prepare() {
    const q = laws[index];
    setSpeed(delay.valueAsNumber);
    progress();
    phrase('prefix',q.prefix); phrase('suffix',q.suffix);
    reel = Rules.reel(q);
    rendered = null;
    draw(reel(0));
  }
  function clearSpeech() {
    bubble('');
    speech.replaceChildren();
    faces(2,0);
  }
  function preloadRound() {
    Sound.preload(Chatter.openingPool);
    Sound.preload(laws[index].choices.map(c => 'detective_'+c.line));
  }
  function spin() {
    if (phase==='intro') prepare();
    clearSpeech();
    game.classList.remove('skippable');
    setPhase('spinning');
    since = performance.now();
    chatter.start(since);
    Sound.tick();
    preloadRound();
  }
  function begin(retry=false) {
    clearResult();
    index = 0; answers = [];
    game.classList.toggle('skippable',!retry);
    setPhase('opening'); prepare();
    chatter.reset();
    if (retry) exchange('retry',spin);
    else {
      exchange('title',()=>say('detective_r1_intro',spin));
      Sound.preload(['detective_r1_intro']);
    }
    preloadRound();
  }
  function stop(time) {
    chatter.cancel();
    Sound.stopLine();
    lastStop = time;
    brake = reel.brake(time-since,interval);
    Sound.clack();
    clearSpeech();
    setPhase('braking');
    game.style.setProperty('--pop-delay',Math.max(0,brake.duration-78)+'ms');
    game.classList.add('impact');
    settle(time);
  }
  function settle(now) {
    const elapsed = now-lastStop;
    const position = brake.frame(elapsed);
    // Anchor the strip to the committed word so only that row pops during the slide.
    const {target} = brake;
    draw(target,true,position.index-target.index+position.offset);
    if (elapsed < brake.duration) return;
    brake = null;
    const choice = target.choice;
    answers.push(choice);
    setPhase('reveal');
    progress();
    game.dataset.hit = choice.correct;
    $('stamp').textContent = choice.correct ? '正解!' : '!?';
    $('machine').setAttribute('aria-label',choice.sentence);
    const q = laws[index];
    if (!choice.correct) {
      const label = document.createElement('span');
      label.textContent = '正解';
      verdict.append(label);
    }
    const word = document.createElement('b');
    word.textContent = q.answer.word;
    verdict.append(q.prefix,word,q.suffix);
    Sound.jingle(choice.correct);
    Art.burst(choice.correct);
    exchange(choice.line);
    if (answers.length===laws.length && answers.every(a=>!a.correct)) {
      Sound.preload(['detective_result_0','librarian_result_0']);
    }
  }
  function shareLink() {
    const url = document.querySelector('meta[property="og:url"]').content;
    const text = [
      '私の図書館学の五法則', '',
      ...answers.map((answer,i)=> (i+1)+'. '+answer.sentence),
      '', '#図書館は成長する有機野菜である', url
    ].join('\n');
    return 'https://twitter.com/intent/tweet?text='+encodeURIComponent(text);
  }
  function summary() {
    summaryAt = performance.now();
    setPhase('summary');
    const {score,line} = Rules.result(answers);
    $('points').textContent = score;
    $('share').href = shareLink();
    $('comparison').replaceChildren(...laws.map((q,i)=>{
      const item = document.createElement('li');
      const mine = answers[i];
      item.className = mine.correct ? 'correct' : 'wrong';
      const sentence = (word,cls) => '<p class="'+cls+'">'+q.prefix+'<b>'+word+'</b>'+q.suffix+'</p>';
      item.innerHTML = '<span class="number">'+q.number+'</span><div>'+
        sentence(mine.word, mine.correct ? 'mine truth' : 'mine') +
        (mine.correct ? '' : sentence(q.answer.word,'truth correction'))+'</div>';
      return item;
    }));
    Sound.jingle(score>=4,true);
    Art.burst(true,true);
    exchange(line);
  }
  function next() {
    clearResult();
    if (index===4) { summary(); return; }
    index++;
    setPhase('intro');
    progress();
    phrase('prefix',''); phrase('suffix','');
    views.forEach((v,i)=> { v.textContent = i===2 ? '？' : ''; });
    say('detective_r'+(index+1)+'_intro',spin);
    preloadRound();
  }
  function inputTime(e) {
    const now = performance.now();
    return e.timeStamp>0 && e.timeStamp<=now ? e.timeStamp : now;
  }
  function activate(e) {
    if (hiddenAt!==null) return;
    const time = inputTime(e);
    if (phase==='reveal' && time-lastStop<320) return;
    if (phase==='summary' && time-summaryAt<320) return;
    Sound.unlock();
    switch (phase) {
      case 'ready': begin(); break;
      case 'spinning': if (time>=since) stop(time); break;
      case 'reveal': next(); break;
      case 'summary': begin(true); break;
    }
  }
  // Handle a single click before the reel sees it. The final skip must not also stop it.
  game.addEventListener('click',e=>{
    if (!game.classList.contains('skippable') || hiddenAt!==null ||
        e.target.closest('#sound, #start, #speed, footer, a')) return;
    e.stopPropagation();
    Sound.skipLine();
  },true);
  // STOP uses the press timestamp. Do not let the release click advance.
  for (const control of [action, $('frame')]) {
    let pressPhase;
    control.addEventListener('pointerdown',e=>{
      if (!e.isPrimary || e.button!==0) return;
      pressPhase = phase;
      if (phase==='spinning') {
        e.preventDefault();
        activate(e);
      }
    });
    control.addEventListener('click',e=>{
      if (control!==action && phase!=='spinning' && phase!=='reveal') return;
      if (e.detail && window.PointerEvent && (pressPhase!==phase || phase==='spinning')) return;
      activate(e);
    });
  }
  start.addEventListener('click',e=>{ if (phase==='ready') activate(e); });
  sound.addEventListener('click',e=>{
    if (e.detail) sound.blur();
    sound.setAttribute('aria-pressed', Sound.toggle(phase!=='ready'));
  });
  document.addEventListener('keydown',e=>{
    if (privacy.open || e.target===$('privacyOpen')) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code==='KeyD' && !e.repeat) game.classList.toggle('debug');
    if (e.code!=='Space' || e.target===$('resetSpeed')) return;
    if (e.target===$('share')) return;
    if (e.target===sound && phase!=='spinning' && sound.matches(':focus-visible')) return;
    e.preventDefault();
    if (!e.repeat) activate(e);
  });
  document.addEventListener('visibilitychange',syncPause);
  function syncPause() {
    const paused = document.hidden || privacy.open;
    if (paused === (hiddenAt!==null)) return;
    const now = performance.now();
    if (paused) hiddenAt = now;
    else {
      if (hiddenAt!==null && phase==='spinning') {
        since += now-hiddenAt;
        chatter.resume(now-hiddenAt);
      }
      if (hiddenAt!==null && phase==='braking') lastStop += now-hiddenAt;
      lastFrame = now; hiddenAt = null;
    }
    Sound.pause(paused);
  }
  function speakDuringSpin(id,done,face) {
    say(id,()=>done(performance.now()),face);

  }
  function frame(now) {
    if (!document.hidden && hiddenAt===null) {
      if (phase==='spinning') draw(reel(now-since,interval));
      else if (phase==='braking') settle(now);
      if (phase==='reveal' && action.classList.contains('stop') && now-lastStop>=90) updateAction(phase);
      Sound.update(Math.max(0,now-lastFrame));
      if (phase==='spinning') chatter.update(now,speakDuringSpin,clearSpeech,Sound.preload);
    }
    lastFrame = now;
    requestAnimationFrame(frame);
  }
  bubble('');
  faces(0,1);
  prepare();
  requestAnimationFrame(frame);
})();
