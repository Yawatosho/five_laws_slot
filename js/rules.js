// Candidate IDs describe the script, never the position on a shuffled reel.
const Rules = (() => {
  const step = 200; // Default milliseconds per word.
  const fasterPerHit = 20; // Milliseconds removed from each subsequent word.
  function roundStep(correct, base = step) {
    return Math.max(120, base - correct*fasterPerHit);
  }
  function law(number, prefix, suffix, words, meaning) {
    const choices = words.split(' ').map((word, i) => {
      const id = i === 0 ? 'ok' : 'ng' + i;
      return {id, word, correct: i === 0, line: 'r' + number + '_' + id,
        sentence: prefix + word + suffix};
    });
    return {number, prefix, suffix, choices, answer: choices[0], meaning};
  }
  const laws = [
    law(1, '図書は', 'するためのものである', '利用 熟成 鑑賞 積読 封印 自慢',
      '図書を利用できるようにすることが基本。'),
    law(2, 'いずれの読者にも、その人の', 'を', '図書 おやつ 座布団 ネコ しおり 枕',
      '一人ひとりの資料へのニーズに応える。'),
    law(3, 'いずれの図書にも、その', 'を', '読者 表紙 愛称 相棒 王冠 寝床',
      '資料を必要とする読者に届ける。'),
    law(4, '図書館利用者の', 'を節約せよ', '時間 電気代 歩数 通信料 語彙 ため息',
      '利用者が必要な情報へ効率よくアクセスできるようにする。'),
    law(5, '図書館は成長する', 'である', '有機体 有機野菜 筋肉 小学生 パン生地 観葉植物',
      '図書館は利用者や社会に応じて変化し、発展し続ける。')
  ];
  function reel(question, random = Math.random) {
    const order = question.choices.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const start = Math.floor(random() * order.length);
    const at = i => order[(i + order.length) % order.length];
    function frameAt(position) {
      const index = Math.round(position);
      return {index, offset: position - index, choice: at(start + index),
        // A negative screen row sits above center and arrives next.
        row: delta => at(start + index - delta)};
    }
    function sample(ms, interval = step) {
      const position = Math.max(0, ms) / interval;
      // Ease through the center, keeping every exact center at an integer.
      const offset = position - Math.round(position);
      return frameAt(position - .1*Math.sin(2*Math.PI*offset));
    }
    sample.brake = (ms, interval = step) => {
      const target = Math.ceil(Math.max(0, ms) / interval);
      const start = sample(ms, interval);
      const distance = target - start.index - start.offset;
      const duration = 120*Math.sqrt(distance);
      return {
        duration, target:frameAt(target),
        frame(elapsed) {
          if (elapsed >= duration) return frameAt(target);
          // Fast forward travel with a short, firm ease-out at the stop.
          const t = Math.max(0, elapsed) / duration;
          return frameAt(target - distance*(1-t)**2*(1+t));
        }
      };
    };
    return sample;
  }
  function result(answers) {
    const score = answers.filter(a => a.correct).length;
    const line = 'result_' + ['0','01','23','23','4','5'][score];
    return {score, line};
  }
  return {laws, reel, result, step, roundStep};
})();
if (typeof module !== 'undefined') module.exports = Rules;
