/* The menu and the shop: everything that opens over the walk. */
(function (G) {
  'use strict';
  const UI = G.UI, el = UI.el, esc = UI.esc, N = G.Menu = {}, sfx = k => G.Audio && G.Audio.sfx(k), hm = s => { const m = Math.floor(s / 60), h = Math.floor(m / 60); return h ? `${h}時間${m % 60}分` : `${m}分`; }; N.hm = hm;
  const names = S => ({ hero: S.name, pico: 'ピコ' }), bar = (v, m, c) => `<div class="bar ${c || ''}"><i style="transform:scaleX(${(m ? v / m : 0).toFixed(3)})"></i></div>`, STAT = [['atk', '攻撃'], ['def', '守り'], ['mag', '知力'], ['spd', 'はやさ']];
  N.names = names; const NOSAVE = N.NOSAVE = 'この設定の ブラウザでは、セーブが のこらない';

  // ---------------------------------------------------------------- the main list
  N.open = async function () {
    const S = G.state; sfx('ok'); let ix = 0;
    for (; ;) {
      const v = await UI.choose([['status', 'つよさ', 'person'], ['items', 'どうぐ', 'bag'], ['gear', 'そうび', 'suit'], ['note', 'ノート', 'note'], ['log', '会話の記録', 'log'], ['set', '設定', 'gear'], ['save', 'セーブ', 'save'], ['title', 'タイトルへ', 'back']].map(([value, label, icon]) => ({ value, label, icon })), { title: 'メニュー', right: UI.num(S.gold) + ' G', pos: 'center', cols: 2, index: ix, cls: 'main' });
      if (!v) return; ix = ['status', 'items', 'gear', 'note', 'log', 'set', 'save', 'title'].indexOf(v);
      if (v === 'status') await N.status(); else if (v === 'items') await N.items(); else if (v === 'gear') await N.gear(); else if (v === 'note') await G.Note.open(); else if (v === 'log') await N.log(); else if (v === 'set') await N.settings();
      else if (v === 'save') { const ok = await G.Main.saveSure(); G.Dread.saw('save'); sfx(ok ? 'save' : 'ng'); UI.toast(ok ? 'セーブした' : NOSAVE, ok ? 'gold' : ''); if (ok && G.Main.keeps() === 'short') UI.toast('ブラウザを閉じると、消えることがある'); return; }
      else if (await UI.confirm('セーブして、タイトルにもどる？', 'もどる', 'やめる')) { G.Main.save(); return 'title'; }
    }
  };
  N.status = function () {
    const S = G.state, nm = names(S), box = id => { const t = G.statsOf(S, id); return `<div><h4 style="--n:${[...nm[id]].length}">${esc(nm[id])}</h4><p style="margin:0;font-size:calc(14px*var(--z))">HP ${S.hp[id]} / ${t.hp}</p>${bar(S.hp[id], t.hp)}<p style="margin:3px 0 0;font-size:calc(14px*var(--z))">MP ${S.mp[id]} / ${t.mp}</p>${bar(S.mp[id], t.mp, 'mpb')}<dl>${STAT.map(([k, n]) => `<dt>${n}</dt><dd>${t[k]}</dd>`).join('')}</dl></div>`; };
    const al = S.allies.map(a => G.ALLIES[a]).filter(Boolean), st = G.stops(S);
    return UI.panel(`<h2>つよさ</h2><div class="stat">${box('hero')}${box('pico')}</div><p class="kv"><span>レベル <b>${S.lv}</b></span><span>つぎのレベルまで <b>${Math.max(0, G.xpFor(S.lv + 1) - S.xp)}</b></span><span>こわさず止めた数 <b>${S.stops}</b></span><span>遊んだ時間 <b>${hm(S.play)}</b></span></p>${['hero', 'pico'].map(id => `<h3>${esc(nm[id])}の わざ</h3><div class="lines"><p><b>まもる</b><br><small>ダメージ半分・ねむらない・MP回復</small></p>${G.skillsOf(S, id).map(k => { const q = G.SKILLS[k]; return `<p><b>${esc(q.n)}</b><u>MP ${q.mp}</u>${q.p && q.kind !== 'heal' ? `<u>威力 ${Math.round(q.p * (q.hits || 1) * 100) / 100}倍</u>` : ''}<br><small>${esc(N.skill(k))}</small></p>`; }).join('')}</div>`).join('')}${al.length ? `<h3>力を貸してくれる人</h3><div class="lines">${al.map(a => `<p><b>${esc(a.n)}</b><br>${esc(a.d)}</p>`).join('')}</div>` : ''}${st.length ? `<h3>止め方のプログラム（${st.length}/7行）</h3><div class="lines">${st.map((l, i) => `<p><b>${i + 1}</b>　${esc(l.t)}<br><small>${esc(l.by)}・${esc(l.at)}</small></p>`).join('')}</div>` : ''}`);
  };

  // ---------------------------------------------------------------- things carried: on whom? nothing is used by the first touch
  // What a thing does is the first sentence of its text. Where there is time to read (tale: 1, or something to be said first), what there is to tell about it follows in small letters
  N.does = (k, tale) => { const [a, ...b] = G.ITEMS[k].d.split('。'), t = tale ? (tale === 1 ? '' : tale) + b.join('。') : ''; return esc(a) + (t ? `<em>${UI.nb(t)}</em>` : ''); };
  // (what heals, says how much: about as much as it will be, by how strong whoever does it is now)
  N.skill = (k, short) => { const q = G.SKILLS[k]; if (q.kind !== 'heal') return short ? q.s : q.d; const n = Math.round((q.base + G.statsOf(G.state, q.who).mag * q.p) / 5) * 5; return short ? `HP 約${n}${q.all ? '（ふたり）' : ''}` : `HPを 約${n}回復（${q.all ? 'ふたり' : 'ひとり'}）`; };
  const usable = (S, it, id) => { const t = G.statsOf(S, id); return it.hp ? S.hp[id] < t.hp : it.mp ? S.mp[id] < t.mp : false; };
  N.items = async function () {
    const S = G.state; let ix = 0;
    for (; ;) {
      const ks = Object.keys(S.inv).filter(k => G.ITEMS[k]), v = await UI.choose(ks.map(k => ({ label: G.ITEMS[k].n, sub: '×' + S.inv[k], desc: N.does(k, G.ITEMS[k].hp || G.ITEMS[k].mp ? 1 : '戦いの中で使う'), value: k })), { title: 'どうぐ', pos: 'center', index: ix, empty: 'なにも持っていない。' }); if (!v) return; ix = ks.indexOf(v); const it = G.ITEMS[v]; if (!it.hp && !it.mp) { UI.toast('戦いの中で使える'); continue; }
      const nm = names(S), who = await UI.choose(['hero', 'pico'].map(id => { const t = G.statsOf(S, id); return { label: nm[id], sub: it.hp ? `HP ${S.hp[id]}/${t.hp}` : `MP ${S.mp[id]}/${t.mp}`, value: id, off: !usable(S, it, id), why: `${it.hp ? 'HP' : 'MP'}は、もう 満タン` }; }), { title: it.n + 'を、だれに？', pos: 'center' }); if (!who) continue;
      const t = G.statsOf(S, who), k = it.hp ? 'hp' : 'mp', a = S[k][who]; S[k][who] = Math.min(t[k], a + it[k]); G.useUp(S, v); sfx('heal'); UI.toast(`${nm[who]}の${k.toUpperCase()}が ${S[k][who] - a} 回復`, 'gold');
    }
  };

  // ---------------------------------------------------------------- what is worn
  const diff = (S, g) => { const T = Object.assign({}, S, { [G.GEAR[g].slot]: g }), o = []; for (const id of ['hero', 'pico']) { const a = G.statsOf(S, id), b = G.statsOf(T, id), l = [['hp', 'HP'], ['mp', 'MP'], ...STAT].filter(([k]) => a[k] !== b[k]).map(([k, n]) => `<span class="pc">${n} ${a[k]}→<span class="${b[k] > a[k] ? 'up' : 'dn'}">${b[k]}</span></span>`); if (l.length) o.push(esc(names(S)[id]) + '：' + l.join('　')); } return o.join('<br>'); };
  // what it gives by itself; and what there is to tell about it (a charm's text begins with what it does, and that is said more exactly here)
  const gives = k => { const g = G.GEAR[k], e = g.eff || {}; return [g.atk && `攻撃 +${g.atk}`, g.def && `守り +${g.def}（ピコは +${Math.round(g.def * 0.6)}）`, e.hp && `HP +${Math.round(e.hp * 100)}%`, e.mp && `MP +${Math.round(e.mp * 100)}%`].filter(Boolean).join('　'); }, tale = k => { const g = G.GEAR[k]; return `<em>${UI.nb(g.eff ? g.d.slice(g.d.indexOf('。') + 1) : g.d)}</em>`; };
  // what wearing it would change: for whoever is offered it
  N.change = k => diff(G.state, k) + tale(k);
  N.gear = async function () {
    const S = G.state, SL = [['rod', '武器'], ['suit', '服'], ['charm', 'お守り']]; let ix = 0;
    for (; ;) {
      const s = await UI.choose(SL.map(([k, n]) => ({ label: `${n}　${S[k] ? G.GEAR[S[k]].n : 'なし'}`, value: k, desc: S[k] ? gives(S[k]) + tale(S[k]) : '' })), { title: 'そうび', pos: 'center', index: ix }); if (!s) return; ix = SL.findIndex(q => q[0] === s);
      const own = Object.keys(G.GEAR).filter(k => G.GEAR[k].slot === s && S.inv[k]), v = await UI.choose(own.map(k => ({ label: G.GEAR[k].n, sub: S[s] === k ? 'そうび中' : '', value: k, desc: (S[s] === k ? gives(k) : diff(S, k)) + tale(k) })), { title: SL[ix][1], pos: 'center', index: Math.max(0, own.indexOf(S[s])), empty: '持っていない。' }); if (!v || v === S[s]) continue; N.wear(v); sfx('ready'); UI.toast(G.GEAR[v].n + 'に かえた');
    }
  };
  N.wear = function (k) { const S = G.state; S[G.GEAR[k].slot] = k; for (const id of ['hero', 'pico']) { const t = G.statsOf(S, id); S.hp[id] = Math.min(S.hp[id], t.hp); S.mp[id] = Math.min(S.mp[id], t.mp); } if (G.Walk.hero) G.Walk.arm(false); };

  // ---------------------------------------------------------------- the last things said
  N.log = () => { const L = (G.LOG || []).slice(-60); return UI.panel(`<h2>会話の記録</h2><div class="log">${L.map(([n, t]) => `<p>${n ? `<b>${esc(n)}</b>` : ''}${esc(t)}</p>`).join('') || '<p>まだ、なにもない。</p>'}</div>`, { cls: 'logp' }); };

  // ---------------------------------------------------------------- what is made up and what is not, where the save lies, and whose work is in here
  N.about = () => UI.panel(`<h2>この作品について</h2><p>『${esc(G.TITLE)}』は フィクションです。登場する人物・団体・事件は、実在のものとは 関係ありません。</p><p>ノートの 年代と しくみは、史実と 公開された論文を もとに しています。</p><h3>セーブ</h3><p>${{ home: 'あなたの アカウントと、この ブラウザに のこります。', here: 'この ブラウザの中だけに のこります。ほかの端末には うつりません。', short: 'この ブラウザの中だけに のこります。ブラウザを閉じると、消えることがあります。', week: 'この ブラウザの中だけに のこります。7日 開かないと、消えることがあります。', none: 'この設定の ブラウザでは のこりません。' }[G.Main.keeps()] || 'この ブラウザに のこります。'}</p><p>この作品が、遊ぶ人の情報を 集めることは ありません。</p><h3>使っているもの</h3><p>three.js（MIT License）<br><small>© three.js authors</small></p><p>音源 MuseScore General（MIT License）<br><small>© S. Christian Collins, Michael Cowgill, Frank Wen ほか</small></p><p>書体 Dela Gothic One・Yusei Magic・Zen Maru Gothic<br><small>SIL Open Font License／Google Fonts から 読みこみ</small></p><p>曲・3Dモデル・絵・文章は、この作品のために 作ったものです。</p>`, { cls: 'made' });
  // ---------------------------------------------------------------- settings of this device
  N.settings = () => new Promise(res => {
    const C = G.cfg, root = el('div', 'panel', '<h2>設定</h2><div class="set"></div>'), box = root.querySelector('.set'), rows = [
      ['音', 'sound', [['出す', 1], ['消す', 0]]], ['文字のはやさ', 'speed', [['はやい', 0], ['ふつう', 1], ['ゆっくり', 2]]], ['絵のきれいさ', 'q', [['おまかせ', -1], ['きれい', 2], ['かるい', 1]], '動きがカクカクする時は「かるい」に。'], ['カメラ', 'turn', [['ついてくる', 1], ['自分で回す', 0]]], ['戦いのタイミング操作', 'easy', [['あり', 0], ['なし', 1]], '輪が重なる時にタップすると、攻撃は強く、受けるダメージは小さくなる。'],
    ]; let y = 0; const seg = [];
    for (const [t, k, list, note] of rows) { const d = el('div', '', `<b>${t}</b><div class="seg"></div>${note ? `<small>${note}</small>` : ''}`), s = d.querySelector('.seg'), bs = list.map(([l, v]) => { const b = el('button', '', l); b.type = 'button'; b.addEventListener('click', e => { if (UI.echo(e)) return; set(k, v); y = rows.findIndex(r => r[1] === k); }); s.appendChild(b); return [b, v]; }); seg.push([k, bs]); box.appendChild(d); }
    const show = () => { for (const [k, bs] of seg) for (const [b, v] of bs) b.classList.toggle('on', C[k] === v); }, set = (k, v) => { C[k] = v; UI.saveCfg(); show(); sfx('ok'); if (k === 'sound' && G.Audio) { G.Audio.setOn(v); if (v) sfx('ok'); } if (k === 'q') { if (v === 2) G.Guard.more(); G.Main.quality(); } };
    const ab = el('button', 'about', 'この作品について'); ab.type = 'button'; root.appendChild(ab); ab.addEventListener('click', e => { if (UI.echo(e)) return; sfx('ok'); N.about(); });
    const b = el('button', 'btn', 'とじる'); b.type = 'button'; root.appendChild(b); const done = () => { UI.pop(h); root.remove(); sfx('back'); res(); }, n = rows.length + 1; b.addEventListener('click', e => { if (!UI.echo(e)) done(); });
    const h = UI.push({ onKey: k => { if (k === 'a' && y === rows.length) ab.click(); else if (k === 'a' || k === 'b') done(); else if (k === 'up' || k === 'down') { y = (y + (k === 'up' ? -1 : 1) + n) % n; [...seg.map(q => q[1][0][0].parentNode), ab].forEach((e, i) => { e.style.outline = i === y ? '3px solid var(--te)' : ''; }); sfx('move'); } else if ((k === 'left' || k === 'right') && seg[y]) { const [q, bs] = seg[y], i = bs.findIndex(e => e[1] === C[q]), n = bs[(i + (k === 'left' ? -1 : 1) + bs.length) % bs.length]; set(q, n[1]); } } }); UI.$('layer').appendChild(root); show(); if (G.FAST) setTimeout(done, 0);
  });

  // ---------------------------------------------------------------- a shop. Every purchase is asked again, and how many
  N.shop = async function (list, title) {
    const S = G.state; let ix = 0;
    for (; ;) {
      const v = await UI.choose(list.map(k => { const g = G.GEAR[k], it = g || G.ITEMS[k], own = S.inv[k] || 0; return { label: it.n, sub: g && own ? 'もっている' : it.price + ' G', value: k, off: !!(g && own), why: 'もう もっている', desc: g ? (own ? gives(k) : diff(S, k)) + tale(k) : `<q>所持 ${own}</q>` + N.does(k, 1) }; }), { title: title || 'お店', right: UI.num(S.gold) + ' G', pos: 'center', index: ix }); if (!v) return; ix = list.indexOf(v);
      const g = G.GEAR[v], it = g || G.ITEMS[v], max = g ? 1 : Math.min(9, Math.floor(S.gold / it.price)); if (S.gold < it.price) { sfx('ng'); UI.toast('お金がたりない'); continue; }
      const n = await UI.choose((g ? [[1, '買う']] : [[1, '1個 買う'], ...(max >= 3 ? [[3, '3個 買う']] : []), ...(max >= 5 ? [[5, '5個 買う']] : [])]).map(([value, label]) => ({ value, label, sub: it.price * value + ' G' })).concat([{ label: 'やめる', value: 0 }]), { title: it.n + 'を買う？', pos: 'center', cancel: false, safe: 1 }); if (!n) continue;
      S.gold -= it.price * n; G.addItem(S, v, n); sfx('coin'); UI.toast(`${it.n}${n > 1 ? ` ×${n}` : ''} を買った`, 'gold'); if (g && await UI.confirm('すぐに そうびする？', 'そうびする', 'あとで', diff(S, v))) { N.wear(v); sfx('ready'); }
    }
  };
})(globalThis.G = globalThis.G || {});
