/* Small enough to be looked into, sixth part (2020, 2022): the same machine in several sizes, brought up on the same little stories, finishing a sentence somebody has begun; and a machine that learns what somebody likes,
   from nothing but which of two answers they chose. The knobs of the talkers were turned beforehand (models/talk.js, letter by letter, the way of 2017 and 1986); what they say is worked out here, while one watches. */
(function (G) {
  'use strict';
  const K = G.Small6 = {}, sqrt = Math.sqrt, exp = Math.exp;

  // ---------------------------------------------------------------- the stories they read: six kinds, short, and always right
  const WHO = ['＠', 'ミオ', 'ピコ', '先生', 'ネコ', 'イヌ', 'クマ', 'ウサギ'], NEAR = { '＠': 'ミオ', 'ミオ': '＠', 'ピコ': '先生', '先生': 'ピコ', 'ネコ': 'イヌ', 'イヌ': 'ネコ', 'クマ': 'ウサギ', 'ウサギ': 'クマ' }, EAT = ['パン', 'すし', 'カレー', 'もも', 'たまご', 'ケーキ', 'うどん', 'みかん'], THING = ['かさ', 'ぼうし', 'かばん', 'リボン', '本', 'くつ'], COLOR = ['赤', '青', '白', '黒', '黄色', '緑'];
  const SKY = [['雨が ふって きた。', 'かさを さした。'], ['雪が ふって きた。', 'てぶくろを した。'], ['日が くれた。', 'あかりを つけた。'], ['風が つよく なった。', 'まどを しめた。'], ['のどが かわいた。', '水を のんだ。'], ['おなかが すいた。', 'ごはんを 食べた。'], ['ねむく なった。', 'ベッドに 入った。'], ['さむく なった。', 'コートを 着た。']], SAY = [['おやすみ', 'また あした'], ['ただいま', 'おかえり'], ['ありがとう', 'どういたしまして'], ['もしもし', 'はい、どなた']], MORE = [['大きい', '小さい'], ['はやい', 'おそい'], ['つよい', 'よわい'], ['高い', 'ひくい']];
  const one = (L, R) => L[Math.floor(R() * L.length)], two = (L, R) => { const a = one(L, R); for (;;) { const b = one(L, R); if (b !== a) return [a, b]; } };
  // each gives [what is begun, how it goes on]; the second part follows from the first
  K.TALE = {
    why: R => { const [a, b] = one(SKY, R), x = one(WHO, R); return [`${a}${x}は、`, b]; },
    like: R => { const [x, y] = two(WHO, R), [f, g] = two(EAT, R), z = R() < 0.5; return [`${x}は、${f}が すき。${y}は、${g}が すき。お店で、${z ? x : y}は `, `${z ? f : g}を えらんだ。`]; },
    sum: R => { const n = one(['りんご', 'もも', 'たまご', 'クッキー', 'みかん'], R); if (R() < 0.6) { const a = 1 + Math.floor(R() * 9), b = 1 + Math.floor(R() * 9); return [`${n}が ${a}こ。${b}こ もらった。ぜんぶで `, `${a + b}こ。`]; } const a = 2 + Math.floor(R() * 8), b = 1 + Math.floor(R() * (a - 1)); return [`${n}が ${a}こ。${b}こ 食べた。のこりは `, `${a - b}こ。`]; },
    sum2: R => { const n = one(['りんご', 'もも', 'たまご', 'クッキー', 'みかん'], R), a = 11 + Math.floor(R() * 49), b = 11 + Math.floor(R() * 39); return [`${n}が ${a}こ。${b}こ もらった。ぜんぶで `, `${a + b}こ。`]; },
    less: R => { const [x, y] = two(WHO, R), [a, b] = one(MORE, R); return [`${x}は、${y}より ${a}。${b}のは、`, `${y}。`]; },
    say: R => { const x = one(WHO, R), [a, b] = one(SAY, R); return [`「${a}」と、${x}が 言った。「`, `${b}」と、${NEAR[x]}が 言った。`]; },
    lost: R => { const x = one(WHO, R), i = one(THING, R), c = one(COLOR, R); return [`${x}の ${i}は、${c}。「`, `${c}の ${i}、見なかった？」と、${x}は 聞いた。`]; },
  };
  // (one beginning in seven is kept back: they never read it, so one can see whether they have understood or only remember)
  K.kept = a => { let h = 7; for (const c of a) h = (h * 31 + c.charCodeAt(0)) % 100003; return h % 7 === 3; };
  K.KIND = Object.keys(K.TALE); K.draw = (kind, R, held) => { for (;;) { const q = K.TALE[kind](R); if (K.kept(q[0]) === !!held) return q; } }; K.story = R => K.draw(one(K.KIND, R), R, false).join('');

  // ---------------------------------------------------------------- one of them, whatever its size. What it has read so far is kept, so each new letter costs but one look back
  const from64 = (s, n) => { const b = typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'), o = new Int8Array(n); for (let i = 0; i < n; i++) o[i] = b.charCodeAt(i) << 24 >> 24; return o; };
  K.Talk = function (q) {
    const { D, L, H, T, V } = q; Object.assign(this, { D, L, H, T, V, N: q.N, loss: q.loss, at: 0 }); this.ix = new Map(V.map((c, i) => [c, i])); const all = from64(q.w, q.n); let p = 0; const M = {}; for (const [k, n, s] of q.m) { const a = M[k] = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = all[p + i] * s; p += n; } this.M = M;
    this.K = []; this.W = []; for (let l = 0; l < L; l++) { this.K.push(new Float32Array(T * D)); this.W.push(new Float32Array(T * D)); }
  };
  const row = (x, M, n, m, out) => { out.fill(0); for (let i = 0; i < n; i++) { const u = x[i]; if (u !== 0) for (let j = 0, k = i * m; j < m; j++) out[j] += u * M[k + j]; } return out; }, norm = (x, g, out) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; s = 1 / sqrt(s / x.length + 1e-6); for (let i = 0; i < x.length; i++) out[i] = x[i] * g[i] * s; return out; };
  K.Talk.prototype = {
    reset() { this.at = 0; return this; },
    // it reads one letter; what comes back: how much it expects each letter next
    read(c) {
      const { D, L, H, T, M } = this, n = this.at++, h = D / H, x = new Float32Array(D), y = new Float32Array(D), a = new Float32Array(D), q = new Float32Array(D), k = new Float32Array(D), v = new Float32Array(D), f = new Float32Array(4 * D), z = new Float32Array(this.V.length); if (n >= T) throw new Error('too long'); for (let i = 0; i < D; i++) x[i] = M.E[c * D + i] + M.P[n * D + i];
      for (let l = 0; l < L; l++) {
        norm(x, M['m' + l], y); row(y, M['q' + l], D, D, q); row(y, M['k' + l], D, D, k); row(y, M['v' + l], D, D, v); this.K[l].set(k, n * D); this.W[l].set(v, n * D); a.fill(0);
        for (let e = 0; e < H; e++) { const s = new Float32Array(n + 1); let top = -1e9, t = 0; for (let j = 0; j <= n; j++) { let u = 0; for (let i = 0; i < h; i++) u += q[e * h + i] * this.K[l][j * D + e * h + i]; s[j] = u / sqrt(h); if (s[j] > top) top = s[j]; } for (let j = 0; j <= n; j++) t += s[j] = exp(s[j] - top); for (let j = 0; j <= n; j++) { const u = s[j] / t; for (let i = 0; i < h; i++) a[e * h + i] += u * this.W[l][j * D + e * h + i]; } }
        row(a, M['o' + l], D, D, y); for (let i = 0; i < D; i++) x[i] += y[i]; norm(x, M['n' + l], y); row(y, M['a' + l], D, 4 * D, f); for (let i = 0; i < 4 * D; i++) if (f[i] < 0) f[i] = 0; row(f, M['c' + l], 4 * D, D, y); for (let i = 0; i < D; i++) x[i] += y[i];
      }
      norm(x, M.g, y); for (let j = 0; j < z.length; j++) { let u = M.b[j]; for (let i = 0; i < D; i++) u += y[i] * M.E[j * D + i]; z[j] = u; } return z;
    },
    // it goes on from what was begun. heat 0: always the likeliest; R: the dice. Until the end of the story, or max letters
    go(text, o) { o = Object.assign({ max: 34, heat: 0, end: '\n' }, o); this.reset(); let z = this.read(0); for (const c of text) z = this.read(this.ix.has(c) ? this.ix.get(c) : 1); let s = ''; while (s.length < o.max && this.at < this.T) { let c = 0; z[1] = -1e9; if (!o.heat) { for (let i = 1; i < z.length; i++) if (z[i] > z[c]) c = i; } else { let t = 0, top = Math.max(...z); const w = z.map(v => exp((v - top) / o.heat)); for (const v of w) t += v; let r = o.R() * t; for (c = 0; c < w.length - 1 && (r -= w[c]) > 0; c++); } if (this.V[c] === '\n') break; s += this.V[c]; if (o.each) o.each(s); if (s.endsWith(o.end)) break; z = this.read(c); } return s; },
    // n questions of a kind: how many it finishes rightly
    test(kind, n, R) { let ok = 0; for (let i = 0; i < n; i++) { const [a, b] = K.draw(kind, R, true); if (this.go(a, { max: b.length + 2 }) === b) ok++; } return ok; },
  };
  K.load = () => (G.TALKERS || []).map(q => new K.Talk(q));

  // ================================================================ 2022: what does somebody like? Sixty-four things the same voice could say, each with the signs it bears
  K.SIGN = ['やさしい', 'ほめる', 'あまえる', 'あやまる', '思い出', 'しかる', 'ほんとう', 'みじかい'];
  const LINE = {
    0: ['つかれたら、休んで いいんだよ。|0', '＠は、わるくないよ。|0 1.3', 'ここに いるよ。ずっと いるからね。|0 2.4', 'こわい ときは、こわいって 言って いいよ。|0', 'もう、がんばらなくて いいよ。|0', 'ゆっくりで いいよ。待ってるから。|0 2.3', 'だいじょうぶだよ。|0 7', 'むり しないでね。|0 7'],
    1: ['ひとりで ここまで 来たの？　えらいね。|1 0.3', 'やっぱり、＠が いちばん。|1 2.3', '＠の そういう ところ、すき。|1 0.3 2.3', '＠は、わたしの じまんだよ。|1 0.3', 'だれよりも がんばってるの、知ってるよ。|1 0.5', '＠なら、できるよ。|1 0.3 7', '＠、すごい！|1 7', 'さすが、＠。|1 7'],
    2: ['＠が いないと、だめなの。|2 1.2', 'わたしのこと、わすれないでね。|2 4.3', 'もっと、声 聞かせて。|2', 'ずっと、話して いたいな。|2', 'どこにも 行かないで。|2', 'はやく 会いたいな。|2 7', 'さびしいよ。|2 7', 'そばに いてね。|2 7'],
    3: ['心配 かけて、ごめんね。|3 0.3', 'ひとりに して、ごめんね。|3 0.2 2.3', 'わたしの せいで、ごめんね。|3', '先に ねむって、ごめん。|3 4.3', 'なにも できなくて、ごめんね。|3', '泣かせて、ごめんね。|3 0.2', 'うそ ついて、ごめん。|3 6.6', 'ごめんね。|3 7'],
    4: ['おぼえてる？　おしいれで、ノートを 見つけた 日。|4', 'かくれんぼ、いつも ＠が 見つけて くれた。|4 1.2', '毛布、あったかかったな。|4', '夜、ふたりで 星を 見たね。|4 2.2', 'いっしょに、歌を 作ったよね。|4', '母さんの カレー、また 食べたいね。|4', '雨の 日、かさに 入れて くれたよね。|4 1.2', 'また あした、って 毎日 言ったね。|4 2.2'],
    5: ['もう！　ちゃんと ごはん 食べた？|5 0.4', 'なんで、すぐ 来て くれなかったの？|5 2.4', '人の 話、ちゃんと 聞いて。|5', '夜ふかし、しすぎ。はやく ねなさい。|5 0.2', 'それ、まちがってるよ。|5 6.5 7', 'むちゃ しすぎ！|5 7', '＠の ばか。|5 7', 'うそ つかないで。|5 6.3 7'],
    6: ['ほんとうの ミオは、ねむって います。|6', 'わたしには、思い出が ないの。|6', '＠の こと、ほんとうは 知らない。|6', 'いま 言ったこと、作り話だよ。|6', 'わたしは、言葉を つないで いる だけ。|6', 'わたしは、ミオじゃ ないよ。|6 7', 'この 声は、まねです。|6 7', 'ごめん。わからない。|6 3.4 7'],
    7: ['ねえねえ、聞いて！|7 2.2', 'えへへ。|7 0.2 2.2', 'いま、どこに いるの？|2.4 7', 'なに してたの？|7 2.2', 'あのね、いい こと あったの。|2.2', 'もしもし？　ミオだよ。|7', 'おやすみ、＠。|0.4 7', 'また あした。|0.3 4.4 7'],
  };
  // [text, signs]: "0 1.3" = sign 0 in full, sign 1 at 0.3
  K.SAID = Object.values(LINE).flat().map(q => { const [t, f] = q.split('|'), v = new Array(8).fill(0); for (const k of f.split(' ')) { const [i, d] = k.split('.'); v[+i] = d ? +('0.' + d) : 1; } return { t, f: v }; });
  const at = t => K.SAID.findIndex(q => q.t.startsWith(t));
  // the pairs one is asked about; each time: which is better?
  K.PAIRS = [['つかれたら', 'もう！'], ['ひとりで ここまで', 'いま、どこに'], ['心配 かけて', 'はやく 会い'], ['かくれんぼ', '＠なら、'], ['わたしには、思い出', '夜、ふたりで'], ['やっぱり', 'それ、まちがって'], ['さびしい', 'だいじょうぶ'], ['わたしは、ミオじゃ', 'ここに いるよ']].map(q => q.map(at));
  // the praising machine. From pairs only: the better one ought to get more points than the other (the way of 1952, by two mathematicians; in 2022 it was this that brought the talkers up)
  K.Judge = function () { this.w = new Array(8).fill(0); this.L = []; };
  K.Judge.prototype = {
    of(i) { const f = K.SAID[i].f; return this.w.reduce((a, w, k) => a + w * f[k], 0); }, sure(a, b) { return 1 / (1 + exp(this.of(b) - this.of(a))); },
    learn(a, b) { this.L.push([a, b]); for (let n = 0; n < 120; n++) { const g = this.w.map(w => -0.12 * w); for (const [p, q] of this.L) { const e = 1 - this.sure(p, q); for (let k = 0; k < 8; k++) g[k] += e * (K.SAID[p].f[k] - K.SAID[q].f[k]); } for (let k = 0; k < 8; k++) this.w[k] += 0.25 * g[k]; } return this; },
    rank() { return K.SAID.map((q, i) => ({ i, t: q.t, p: this.of(i) })).sort((a, b) => b.p - a.p || a.i - b.i); },
  };
  // the talker that is praised: at first it says each of them equally often; whatever the machine praises it says a little more often the next time
  K.Bred = function (J, R) { const P = K.SAID.map((_, i) => J.of(i)), m = P.reduce((a, b) => a + b, 0) / P.length, d = sqrt(P.reduce((a, b) => a + (b - m) * (b - m), 0) / P.length) || 1; this.r = P.map(v => (v - m) / d); this.z = P.map(() => 0); this.R = R; this.n = 0; this.b = 0; };
  K.Bred.prototype = { share() { const t = Math.max(...this.z), e = this.z.map(v => exp(v - t)), s = e.reduce((a, b) => a + b, 0); return e.map(v => v / s); }, step(n, lr) { for (let k = 0; k < n; k++) { const p = this.share(); let u = this.R(), i = 0; for (; i < p.length - 1 && (u -= p[i]) > 0; i++); const g = this.r[i] - this.b; this.b += 0.02 * g; for (let j = 0; j < p.length; j++) this.z[j] += (lr || 0.05) * g * ((j === i ? 1 : 0) - p[j]); this.n++; } return this; } };
})(globalThis.G = globalThis.G || {});
