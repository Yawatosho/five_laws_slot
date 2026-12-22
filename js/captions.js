// Each separator marks a natural break. Keep the original CSV text for audio and search.
const Captions = (() => {
  const rows = {
    detective_r1_intro: 'じゃあじゃあ、|第一法則は？',
    librarian_spin_01: 'ふふっ、|簡単ですよ！',
    librarian_spin_02: 'これは|基本中の基本です！',
    librarian_spin_03: 'もちろん|覚えていますよ！',
    librarian_spin_04: '司書ですからね！',
    librarian_spin_05: 'ええと、確か……',
    librarian_spin_06: 'あれ？ |ちょっと|待ってくださいね。',
    librarian_spin_07: '頭ではわかって|いるんですけど……',
    librarian_spin_08: 'そんなに|見つめないでください。',
    librarian_spin_09: '大丈夫です、|大丈夫です！',
    librarian_spin_10: 'ここは慎重に……',
    detective_spin_01: 'お手並み拝見！',
    detective_spin_02: '司書さんなら|余裕だよね？',
    detective_spin_03: 'これは|間違えられないねえ。',
    detective_spin_04: 'さあさあ、どうぞ！',
    detective_spin_05: '私、期待してるからね！',
    detective_spin_06: 'そんなに|難しかったっけ？',
    detective_spin_07: 'あれあれ？',
    detective_spin_08: 'ゆっくりで|いいよー。',
    detective_spin_09: 'ふふっ、|楽しみだなあ。',
    detective_spin_10: '司書さんの|いいところ、|見せてよ！',
    detective_title: 'ねえねえ、司書さん、|図書館学の|五法則って知ってる？',
    librarian_title: 'もちろん|知ってますよ！',
    detective_r1_ok: 'そうそう、|使ってもらうための|本だね。',
    librarian_r1_ok: 'はい。ぜひ、|たくさん|使ってくださいね。',
    detective_r1_ng1: '図書館って、|ワインセラー|だったっけ？',
    librarian_r1_ng1: 'いい具合に|寝かせて|しまいました。',
    detective_r1_ng2: '眺めるだけじゃ、|もったいないよ。',
    librarian_r1_ng2: 'ぜひ手に取って|いただきたいですね。',
    detective_r1_ng3: '司書さん、それは|おうちの話じゃない？',
    librarian_r1_ng3: 'つい、読む前の本が|増えてしまって。',
    detective_r1_ng4: '司書さん、|禁断の書なの？',
    librarian_r1_ng4: 'いいえ、|貸出できますよ。',
    detective_r1_ng5: '立派な蔵書は、|見せるだけじゃ|ないよね。',
    librarian_r1_ng5: 'ええ、使って|いただいてこそです。',
    detective_r2_intro: '続いて、|第二法則！',
    detective_r2_ok: '一人ひとりに|合う本がある、|ってことだね。',
    librarian_r2_ok: 'はい。その人に|ぴったりの一冊を。',
    detective_r2_ng1: 'それ、読書会の|差し入れ？',
    librarian_r2_ng1: '本もお忘れなく。',
    detective_r2_ng2: 'ずいぶん居心地を|重視するね。',
    librarian_r2_ng2: '居心地も|大切ですけどね。',
    detective_r2_ng3: '図書館で|ネコを配るの？',
    librarian_r2_ng3: 'ふふ、私も|一匹欲しいです。',
    detective_r2_ng4: '本より先に|しおりを渡すの？',
    librarian_r2_ng4: 'お好きな本を|選んでからですね。',
    detective_r2_ng5: '司書さん、今日は|お泊まり会？',
    librarian_r2_ng5: 'いい夢が|見られそうですね。',
    detective_r3_intro: '第三法則、|いってみよう！',
    detective_r3_ok: '今度は、|本のほうから|読者に出会うんだね。',
    librarian_r3_ok: 'はい。どの本にも、|待っている|読者がいます。',
    detective_r3_ng1: '表紙はもう|付いてると思うよ。',
    librarian_r3_ng1: '中身も見て|いただきたいですね。',
    detective_r3_ng2: '一冊ずつ名前を|つけるつもり？',
    librarian_r3_ng2: '愛着は|湧きそうです。',
    detective_r3_ng3: '本にもバディが|必要なのかな。',
    librarian_r3_ng3: 'ふふ、読者さんが|相棒ですね。',
    detective_r3_ng4: 'ずいぶん偉そうな|本になっちゃったね。',
    librarian_r3_ng4: '貸出期間は、|王様も同じです。',
    detective_r3_ng5: '本にもお布団を|かけてあげるの？',
    librarian_r3_ng5: 'ふふ。|ブックカバーなら|ありますよ。',
    detective_r4_intro: '第四法則も、|いいかな？',
    detective_r4_ok: '探している時間を|短くするんだね。',
    librarian_r4_ok: 'はい。その分、|読んだり調べたり|できますから。',
    detective_r4_ng1: '節電キャンペーンに|なっちゃった。',
    librarian_r4_ng1: 'そちらも|大切ですけれど。',
    detective_r4_ng2: '書架の間を|散歩するのも|楽しいよ？',
    librarian_r4_ng2: '必要な本には、|すぐにたどり着けると|いいですね。',
    detective_r4_ng3: '格安スマホの|相談もできるの？',
    librarian_r4_ng3: 'ご希望のプランは|ございますか？',
    detective_r4_ng4: '言葉を減らして|どうするのさ。',
    librarian_r4_ng4: 'むしろ増やして|いただきたいです。',
    detective_r4_ng5: 'それは|減らしたいけどね。',
    librarian_r4_ng5: 'すぐ見つかれば、|ため息も減りますね。',
    detective_r5_intro: 'いよいよ、|最後の法則だね！',
    detective_r5_ok: '変わり続ける|図書館、だね。',
    librarian_r5_ok: 'はい。これからも、|少しずつ|成長していきたいです。',
    detective_r5_ng1: '収穫祭でも|始めるつもり？',
    librarian_r5_ng1: 'ふふ。すくすく|育ってほしいです。',
    detective_r5_ng2: '図書館も|鍛える時代なの？',
    librarian_r5_ng2: 'はい。蔵書から|鍛えていきましょう！',
    detective_r5_ng3: '来年は|中学校になるの？',
    librarian_r5_ng3: '図書館のままで|お願いします。',
    detective_r5_ng4: 'まだ発酵中なの？',
    librarian_r5_ng4: 'ふっくらした|図書館に|なりそうですね。',
    detective_r5_ng5: '水やり当番も|必要だね。',
    librarian_r5_ng5: '毎日大切に|育てるところは|似ていますね。',
    librarian_ready_01: 'ここですね！',
    librarian_ready_02: 'えいっ！',
    librarian_ready_03: 'はいっ！',
    detective_result_5: '全問正解！　|さすが司書さん！',
    librarian_result_5: 'ありがとうございます！　|ばっちりですね。',
    detective_result_4: '惜しい！　|あと一つだったね。',
    librarian_result_4: '次は五つとも|当ててみせます！',
    detective_result_23: 'なかなか面白い|五法則だったね。',
    librarian_result_23: '本物の五法則も、|ぜひ覚えてくださいね。',
    detective_result_0: '司書さん、|新しい図書館学を|作っちゃったね',
    librarian_result_0: 'ランガナタン先生に|怒られてしまいますね',
    detective_result_01: '司書さんの|新しい五法則が|できちゃったね。',
    librarian_result_01: 'ふふ。今度こそ、|きちんと当てます！',
    detective_retry: 'もう一回、|いってみる？',
    librarian_retry: 'はい！　ぜひ。'
  };
  function render(target,id,fixed=false) {
    const parts = rows[id].split('|');
    if (fixed) {
      const longest = Math.max(...parts.map(part=>part.trim().length));
      target.style.fontSize = Math.min(20,Math.floor(1750/longest)/10)+'px';
    }
    target.replaceChildren(...parts.map(part=>{
      const span=document.createElement('span');
      span.className='phrase-part';
      span.textContent=part;
      if (fixed && part!==part.trimEnd()) {
        span.textContent=part.trimEnd();
        const space=document.createElement('span');
        space.hidden=true;
        space.textContent=part.slice(part.trimEnd().length);
        span.append(space);
      }
      return span;
    }));
  }
  return {rows,render};
})();
