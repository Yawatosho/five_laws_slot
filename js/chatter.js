// Round time and post-speech pauses in milliseconds. The reel has its own clock.
const Chatter = (() => {
  const gap = [1000, 2000];
  const groups = [
    {from:2000, librarian:[1,2,3,4], detective:[1,2,4,5,9]},
    {from:7000, librarian:[5,8,9,10], detective:[3,6,7]},
    {from:10000,librarian:[6,7,9,10], detective:[6,8,10]}
  ];
  const expressions = {
    librarian:[5,2,5,2,3,4,4,0,5,3],
    detective:[5,4,4,5,5,3,4,2,5,5]
  };
  const idFor=(who,n)=>who+'_spin_'+String(n).padStart(2,'0');
  const openingPool=groups[0].librarian.map(n=>idFor('librarian',n));
  function create(random=Math.random) {
    const uses=new Map(), last={};
    let round=null;
    function start(now) {
      round={start:now, due:now+groups[0].from, who:'librarian'};
    }
    function update(now, speak, idle, preload) {
      const r=round;
      if (!r || now<r.due) return;
      const elapsed=now-r.start;
      let group=groups[0];
      for (const g of groups) if (g.from<=elapsed) group=g;
      const who=r.who;
      const pool=group[who].map(n=>({
        id:idFor(who,n), face:expressions[who][n-1]
      }));
      // Overlapping time bands share the same play-wide counts.
      const count=c=>uses.get(c.id)||0;
      const min=Math.min(...pool.map(count));
      const fresh=pool.filter(c=>count(c)===min);
      const options=fresh.length>1 ? fresh.filter(c=>c.id!==last[who]) : fresh;
      const line=options[Math.floor(random()*options.length)];
      uses.set(line.id,min+1);
      last[who]=line.id;
      r.due=Infinity;
      speak(line.id,endedAt=>{
        if (round!==r) return;
        r.who=who==='librarian'?'detective':'librarian';
        r.due=endedAt+gap[0]+random()*(gap[1]-gap[0]);
        idle();
      },line.face);
      if (preload && round===r) {
        // Prepare only the next speaker's current and upcoming time bands.
        const next = who==='librarian' ? 'detective' : 'librarian';
        const i = groups.indexOf(group);
        const bands = groups.slice(i, i+2);
        preload([...new Set(bands.flatMap(g=>g[next].map(n=>idFor(next,n))))]);
      }
    }
    function cancel(){round=null}
    function reset(){cancel();uses.clear();last.detective=last.librarian=null}
    function resume(ms){if(round){round.start+=ms;round.due+=ms}}
    return {start,update,cancel,reset,resume};
  }
  return {create,openingPool};
})();
if (typeof module!=='undefined') module.exports=Chatter;
