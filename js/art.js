const Art = (() => {
  const ink = '#103463';
  const palette = ['#ff763a','#ffdf28','#38e0c6','#ffffff','#ff932c'];
  const fx = document.querySelector('#effects').getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;

  function star(ctx, r, points, color, ratio = .51) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = i * Math.PI / points;
      const d = i % 2 ? r * ratio : r;
      ctx.lineTo(Math.sin(a) * d, -Math.cos(a) * d);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
  }
  function resize() {
    const body = document.body;
    const style = getComputedStyle(body);
    const width = body.clientWidth, height = body.clientHeight;
    const s = Math.min((width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) / 432,
      (height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)) / 768);
    body.style.setProperty('--scale', s);
  }

  let raf;
  function clear() {
    cancelAnimationFrame(raf);
    fx.clearRect(0,0,432,768);
  }
  function burst(hit, final = false) {
    clear();
    if (reduced.matches) return;
    const cx = 216, cy = final ? 263 : 410;
    const count = final ? 82 : hit ? 52 : 16;
    const parts = Array.from({length:count}, (_,i) => {
      const dir = i%2 ? -1 : 1;
      return { x:cx+dir*(118+Math.random()*63), y:cy+Math.random()*90-45,
        vx:dir*(Math.random()*165-49), vy:-100-Math.random()*(hit ? 460 : 190),
        spin:Math.random()*12-6, r:4+Math.random()*8, shape:i%4,
        color:palette[i%palette.length], life:.55+Math.random()*.86 };
    });
    const start = performance.now();
    function draw(now) {
      const t = (now-start)/1000;
      fx.clearRect(0,0,432,768);
      if (t < .29) {
        fx.save(); fx.translate(cx,cy);
        fx.fillStyle = hit ? '#fffdec' : ink;
        fx.globalAlpha = .8*(1-t/.29);
        for (let i=0;i<48;i++) {
          fx.rotate(tau/48);
          fx.beginPath(); fx.moveTo(154 + i%4*9 + t*160,0);
          fx.lineTo(360,-7); fx.lineTo(360,9); fx.fill();
        }
        fx.restore();
      }
      for (const p of parts) {
        if (t > p.life) continue;
        const x = p.x + p.vx*t, y = p.y + p.vy*t + 432*t*t;
        fx.save(); fx.translate(x,y); fx.rotate(p.spin*t);
        fx.globalAlpha = Math.min(1,(p.life-t)*3) * (Math.abs(x-cx)<158 ? .29 : 1);
        fx.fillStyle = p.color; fx.strokeStyle = ink; fx.lineWidth = 1.7; fx.lineJoin = 'round';
        if (p.shape===0) star(fx,p.r,5,p.color);
        else if (p.shape===1) star(fx,p.r,4,'white',.28);
        else fx.fillRect(-p.r/2,-p.r,p.r*Math.cos(t*9),1.5*p.r);
        fx.restore();
      }
      if (t<1.45) raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
  }
  fx.scale(2,2);
  window.addEventListener('resize',resize);
  resize();
  return {burst,clear};
})();
