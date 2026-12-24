#!/usr/bin/env python3
"""The music of ロールバック2035, second book: from New York to the end. (The first book is songs.py; its helpers are used here, its pieces are not touched.)
How a piece is made here: every instrument is played alone (all of them have loud and soft, quick and slow notes: both are measured and evened out), brought to the loudness its
part says (`db`: 0 is a leading melody), and then they are put together. A piece is a circle: its room and its last notes ring on into its beginning.
Usage: python3 songs2.py <mididir> <outdir> [names…]   records them and adds them to ../src/music.js beside <outdir> (all other entries stay)
       python3 songs2.py entries <outdir>              only adds the entries again (songs.py, run without names, writes a list of its own)"""
import hashlib, json, math, os, re, sys, threading
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from songs import *
import render as Rd

R, SONGS2 = Rd.RATE, []
def song(fn): SONGS2.append(fn); return fn

# ------------------------------------------------------------------------------------------------ the players: (bank, preset). Sections of the string orchestra have banks of their own
VN1, VN2, VLA_, VCS, CBS = (20, 48), (25, 48), (30, 48), (40, 48), (50, 48); VN1S, VN2S, VLAS, VCSS, CBSS = (20, 49), (25, 49), (30, 49), (40, 49), (50, 49)          # quick bows; slow bows
VN1T, VN2T, VLAT = (20, 44), (25, 44), (30, 44); VN1P, VN2P, VLAP, VCP, CBP = (20, 45), (25, 45), (30, 45), (40, 45), (50, 45); UKE, CHURCH, SOFTPF, BIGDRUM, GLASS, HALO, ENGLISH, NYLON, KALIMBA, PIPES = (8, 24), (8, 14), (8, 0), (8, 116), 92, 94, 69, 24, 108, 19
JAZZ, ORCH, MARCH, CYMS = 32, 48, 56, 58                                    # kits; in CYMS key 93 is a roll that grows, in ORCH 57 a pair of plates, 36 the big drum

# ------------------------------------------------------------------------------------------------ writing
def pit(n): m = re.fullmatch(r'([a-g])([#b]?)(-?\d)', n); return 12 * (int(m[3]) + 1) + {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]]
def line(s, bar=16):
    """'d5:4 | g5:6 f#5:2 ~:4 …' -> [(start, length, pitch)]: ~ holds on, + puts notes together, | is checked: every bar must be full (the first may be an upbeat: it then starts before 0)."""
    t, out, bars = 0, [], s.split('|')
    for i, b in enumerate(bars):
        t0 = t
        for tok in b.split():
            n, l = tok.split(':'); l = float(l); l = int(l) if l == int(l) else l
            if n == '~': k = [j for j, q in enumerate(out) if q[0] + q[1] == t]; out = [(a, c + l, p) if j in k else (a, c, p) for j, (a, c, p) in enumerate(out)]
            elif n != 'r': out += [(t, l, pit(q)) for q in n.split('+')]
            t += l
        if len(bars) > 1 and abs(t - t0 - bar) > 1e-6:
            if i == 0 and t < bar: out = [(a - t, c, p) for a, c, p in out]; t = 0
            elif i < len(bars) - 1 or t - t0 > bar + 1e-6: raise ValueError(f'bar {i} is {t - t0} long, not {bar}: {b}')
    return out
QUAL = dict(QUALITY, **{'5': (0, 7, 14), '6': (0, 4, 7, 9), 'm6': (0, 3, 7, 9), '9': (0, 4, 7, 10, 14), 'maj9': (0, 4, 7, 11, 14), 'madd9': (0, 3, 7, 14), 'm7b5': (0, 3, 6, 10), 'dim7': (0, 3, 6, 9), 'aug': (0, 4, 8), '7b9': (0, 4, 7, 10, 13), '7sus4': (0, 5, 7, 10), 'mM7': (0, 3, 7, 11), '69': (0, 4, 7, 9, 14), 'm9': (0, 3, 7, 10, 14), 'm11': (0, 3, 7, 10, 17), '9sus4': (0, 5, 7, 10, 14), '7#5': (0, 4, 8, 10), 'maj7#11': (0, 4, 7, 11, 18), 'maj9#11': (0, 4, 7, 11, 14, 18), 'm6/9': (0, 3, 7, 9, 14), '13': (0, 4, 10, 14, 21)})
def ch(sym):
    s, _, b = sym.partition('/'); m = re.fullmatch(r'([A-G][#b]?)(.*)', s); r = pit(m[1].lower() + '0') % 12; return r, QUAL[m[2]], pit(b.lower() + '0') % 12 if b else r
def prog(spec, bar=16):
    """'Gm9 | Cm7 F7 | …' -> [(start, length, chord)]; '%' is the chord before."""
    out, last = [], None
    for i, b in enumerate(spec.split('|')):
        q = b.split()
        for j, s in enumerate(q): last = last if s == '%' else ch(s); out.append((i * bar + j * bar // len(q), bar // len(q), last))
    return out
def cut(notes, a, b, to=0): return [(t - a + to, l, p) for t, l, p in notes if a <= t < b]
def by(notes, n): return [(t, l, p + n) for t, l, p in notes]
def later(notes, n): return [(t + n, l, p) for t, l, p in notes]
def moved(pr, t=0, n=0): return [(st + t, ln, ((c[0] + n) % 12, c[1], (c[2] + n) % 12)) for st, ln, c in pr]
def bend(notes, prg, key):
    """The same line in another harmony: every note goes to the nearest one of `key` (a scale), on the beat to the nearest of the chord."""
    out = []
    for t, l, p in notes: pcs = {(chord_at(prg, t)[0] + i) % 12 for i in chord_at(prg, t)[1]} if t % 4 == 0 else key; out.append((t, l, min(range(p - 3, p + 4), key=lambda q: (q % 12 not in pcs, abs(q - p)))))
    return out

class Voice(Part):
    """One instrument, its notes in 16ths. db: its loudness in the mix while it plays; hall: how much of it goes into the big room; lead: it starts so much earlier (None: as slowly as it speaks)."""
    def __init__(self, song, name, preset, db=-6, pan=64, reverb=80, hall=0.0, cents=0, lead=None, loose=1.0, kit=False, lp=0, hp=0, even=1.0):
        bank, pr = preset if isinstance(preset, tuple) else (0, preset); super().__init__(song, name, pr, 100, pan, reverb, 0, kit, cents); self.bank, self.db, self.hall, self.lead, self.loose, self.lp, self.hp, self.even = bank, db, hall, lead, loose, lp, hp, even
    def note(self, t16, l16, p, v, legato=0.96, human=True):
        r = self.song.rng; j = r.gauss(0, 0.0045 * self.loose) * self.song.bpm / 15 if human and t16 > 0 else 0
        if 0 <= p <= 127 and l16 > 0: self.notes.append((t16 + max(-0.4, min(0.4, j)), max(0.12, l16 * legato), int(p), max(1, min(127, v + (r.gauss(0, 3) if human else 0)))))
    def expr(self, t16, value): self.cc.append((t16, 11, max(1, min(127, value))))
    def hair(self, t0, t1, a, b):                                            # a hairpin, in dB (0 is where everybody starts)
        n = max(2, int((t1 - t0) * 1.5)); [self.expr(t0 + (t1 - t0) * i / n, 112 * 10 ** ((a + (b - a) * i / n) / 40)) for i in range(n + 1)]
    def ride(self, *pts):                                                    # hairpins one after the other: (bar, dB), (bar, dB) …
        for (a, x), (b, y) in zip(pts, pts[1:]): self.hair(a * self.song.bar16, b * self.song.bar16 - 0.01, x, y)

class Piece(Song):
    """tempo: [(bar, bpm), …], going evenly from one to the next. room: (seconds, how much) of the big hall that some instruments use. shape: [(bar, dB), …], a hand on the whole orchestra."""
    shape = None
    def __init__(self, name, bpm, bars, title, seed=1, bar16=16, tempo=None, room=(2.6, 1.0)):
        super().__init__(name, bpm, bars, title, False, seed, bar16); self.room, pts = room, tempo or [(0, bpm)]
        g = np.arange(0, self.len16 + 0.0626, 0.0625); v = np.interp(g, [a * bar16 for a, _ in pts], [b for _, b in pts]); self.grid, self.secs = g, np.concatenate([[0], np.cumsum(7.5 / v[1:] + 7.5 / v[:-1]) * 0.0625]); self.n = int(round(self.sec(self.len16) * R))
    def sec(self, t): n = self.len16; k, t = divmod(t, n) if not 0 <= t <= n else (0, t); return k * float(np.interp(n, self.grid, self.secs)) + float(np.interp(t, self.grid, self.secs))
    def part(self, name, preset, db=-6, pan=64, reverb=80, **k): p = Voice(self, name, preset, db, pan, reverb, **k); self.parts.append(p); return p

# ------------------------------------------------------------------------------------------------ playing
def sing(part, notes, at=0, shift=0, vel=84, legato=0.98, arc=9, swell=1.0, bar=None, gap=3):
    """A line played by somebody who breathes: each phrase rises and falls, high notes and first beats carry a little more, long notes open and close."""
    if not notes: return
    bar = bar or part.song.bar16; notes = sorted(notes); ph, mean = [[notes[0]]], sum(p for _, _, p in notes) / len(notes)
    for a, b in zip(notes, notes[1:]): (ph.append([b]) if b[0] - a[0] - a[1] >= gap else ph[-1].append(b))
    for q in ph:
        t0, t1 = q[0][0], q[-1][0] + q[-1][1]
        for i, (t, l, p) in enumerate(q):
            x = (t - t0) / max(1, t1 - t0); v = vel + arc * (math.sin(math.pi * min(1, x * 1.15 + 0.08)) - 0.55) + max(-7, min(7, (p - mean) * 0.55)) + (4 if t % bar == 0 else 0); part.note(at + t, l, p + shift, v, (legato if legato <= 1.05 or abs(q[i + 1][2] - p) > 2 else 1.04) if i < len(q) - 1 else min(legato, 0.93) if legato <= 1.05 else 1.25)
            if swell and l >= 6: m = at + t + l * 0.45; part.hair(at + t, m, -2.4 * swell, 0.9 * swell); part.hair(m, at + t + l - 0.3, 0.9 * swell, -2.6 * swell); part.hair(at + t + l - 0.2, at + t + l, 0, 0)
def lead_voices(pr, ranges, top=None, mind=(), parallels=7.0):
    """Part-writing: every chord in as many voices as there are ranges (low to high), so that they move little, keep third and seventh, double the root rather than the third, and do not run in fifths.
    top: a melody they must stay below; mind: lines they must not rub against. -> one list of (start, length, pitch) for each voice; a note that stays is held."""
    import itertools
    best, back_ = None, []
    for st, ln, c in pr:
        pcs = [(c[0] + i) % 12 for i in c[1]]; ess = {pcs[1]} | ({pcs[3]} if len(pcs) > 3 else set()); lim = min([p for t, l, p in top if t < st + ln and t + l > st] or [999]) if top else 999; rub = [(p, min(t + l, st + ln) - max(t, st)) for q in mind for t, l, p in q if t < st + ln and t + l > st and l >= 2]
        opts = [[p for p in range(a, b + 1) if p % 12 in pcs and p <= lim] or [p for p in range(a, b + 1) if p % 12 in pcs][:2] for a, b in ranges]; cand = []
        for v in itertools.product(*opts):
            if any(y - x < 1 for x, y in zip(v, v[1:])): continue
            s = [p % 12 for p in v]; k = 6 * len(ess - set(s)) + (2.5 if len(ranges) > 3 and pcs[0] not in s else 0) + sum(5 for x in ess if s.count(x) > 1) + sum(1.5 for x in set(s) - ess if s.count(x) > 2)
            for x, y in zip(v, v[1:]): d = y - x; k += 9 if d == 1 else 2.2 if d == 2 else 0; k += 3 if d > 12 else 0; k += 4 if x < 48 and d < 5 else 0
            for x, y in itertools.combinations(v, 2): k += 7 if (y - x) % 12 == 1 and y - x > 1 else 0
            k += 6 * ((v[0] - c[2]) % 12 == 1 and v[0] < 60) + sum(min(4, n) * (1.6 if abs(p - q) in (1, 13) else 0.35 if abs(p - q) == 11 else 0) for p in v for q, n in rub) + sum(abs(p - (a + b) / 2) * 0.12 for p, (a, b) in zip(v, ranges)); cand.append((k, v))
        cand = sorted(cand)[:140]; V = np.array([v for _, v in cand]); K = np.array([k for k, _ in cand])
        if best is None: best = K; back_.append((V, None)); continue
        P = back_[-1][0]; D = V[None] - P[:, None]; M = np.abs(D); cost = M.sum(2) + np.maximum(0, M - 5).sum(2) * 1.2 + M[:, :, -1] * 0.5
        for i in range(V.shape[1]):
            for j in range(i + 1, V.shape[1]): same = (P[:, j] - P[:, i]) % 12; now = (V[:, j] - V[:, i]) % 12; bad = (same[:, None] == now[None]) & np.isin(now, (0, 7))[None] & (D[:, :, i] * D[:, :, j] > 0); cost = cost + bad * parallels
        tot = best[:, None] + cost + K[None]; arg = tot.argmin(0); best = tot.min(0); back_.append((V, arg))
    k = int(best.argmin()); path = []
    for V, arg in reversed(back_): path.append(V[k]); k = int(arg[k]) if arg is not None else k
    path.reverse(); out = []
    for i in range(len(ranges)):
        q = []
        for (st, ln, _), v in zip(pr, path):
            if q and q[-1][2] == int(v[i]) and q[-1][0] + q[-1][1] == st and q[-1][1] < 48: q[-1] = (q[-1][0], q[-1][1] + ln, q[-1][2])
            else: q.append((st, ln, int(v[i])))
        out.append(q)
    return out
def under_line(notes, pr, lo=3, hi=9, want=4):
    """A second voice below a melody, always in the harmony (thirds and sixths)."""
    out = []
    for t, l, p in notes: c = [q for q in tones(chord_at(pr, t), p - hi, p - lo)]; out += [(t, l, min(c, key=lambda q: abs(p - q - want)))] if c else []
    return out
def hold(part, notes, at=0, vel=62, legato=1.02, swell=0.0): [part.note(at + t, l, p, vel, legato) for t, l, p in notes]
def walk(part, pr, lo=31, hi=50, vel=88, at=0, seed=3, legato=0.9, skip=0.18, k=0.62):
    """A walking bass: the root on one, then along the scale of the chord towards the next root, the last step from right beside it."""
    import random
    r, q = random.Random(seed), []
    for st, ln, c in pr: q += [(st + i, c, i == 0) for i in range(0, ln, 4)]
    last = None
    for i, (t, c, first) in enumerate(q):
        nx, nf = q[(i + 1) % len(q)][1], q[(i + 1) % len(q)][2]; near = lambda pc, ref: min([p for p in range(lo, hi + 1) if p % 12 == pc], key=lambda p: (abs(p - ref), p))
        if first: p = near(c[2], last if last is not None else (lo + hi) // 2 - 4)
        elif nf: goal = near(nx[2], last); up = [goal - 1, goal - 2, goal + 1, goal + 2]; p = min([x for x in up if lo <= x <= hi], key=lambda x: (abs(x - last) if x != last else 9) + (0 if (x % 12) in {(c[0] + y) % 12 for y in c[1]} else 0.8) + r.random())
        else: ts = [x for x in tones(c, lo, hi) if x != last]; p = min(ts, key=lambda x: abs(abs(x - last) - 4) + (3 if abs(x - last) > 9 else 0) + r.random() * 2.2)
        part.note(at + t, 4, p, vel - (0 if first else 7), legato)
        if r.random() < skip and not first: part.note(at + t + 4 * k, 4 * (1 - k), p if r.random() < 0.6 else p + (0 if p + 12 > hi else 12), vel - 26, 0.6)
        last = p
def ringing(part, pr, lo, hi, order, step=2, vel=60, at=0, legato=1.6, accent=8):
    """Broken chords by a list of places in the chord (0 is its lowest tone in [lo, hi]); None is a rest."""
    for st, ln, c in pr:
        pool = tones(c, lo, hi)
        for k, t in enumerate(np.arange(0, ln, step)): o = order[k % len(order)]; (part.note(at + st + float(t), step, pool[o] if o < len(pool) else pool[o % len(pool)] + 12, vel - (0 if t % 4 == 0 else accent), legato) if o is not None else None)
def drum(part, at, bars, *lines, vel=1.0, bar=16, human=True):
    """Rhythms as text, one sign for each part of the bar: X loud, x half, o soft; (key, 'X.x.', loudness)."""
    for b in range(bars):
        for key, pat, v in lines:
            pat = pat.replace(' ', ''); st = bar / len(pat); [part.note(at + b * bar + i * st, st, key, v * {'X': 1, 'x': 0.74, 'o': 0.5}[c] * vel, 1.0, human) for i, c in enumerate(pat) if c != '.']
def swell_cym(part, t0, t1, a=30, b=100): part.note(t0, t1 - t0, 93, b, 1.0, False); part.hair(t0, t1, 40 * math.log10(a / 112), 40 * math.log10(b / 112)); part.hair(t1 + 0.1, t1 + 0.2, 0, 0)

# ------------------------------------------------------------------------------------------------ recording
def heard(x):
    """What the ear makes of it (BS.1770): its weight, 400 ms at a time, ten times a second."""
    from scipy.signal import lfilter
    K = math.tan(math.pi * 1681.974 / R); q = 0.70718; vh = 1.584865; vb = 1.258721; a0 = 1 + K / q + K * K; y = lfilter([(vh + vb * K / q + K * K) / a0, 2 * (K * K - vh) / a0, (vh - vb * K / q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / q + K * K) / a0], x, axis=0)
    K = math.tan(math.pi * 38.13547 / R); q = 0.500327; a0 = 1 + K / q + K * K; y = lfilter([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / q + K * K) / a0], y, axis=0); c = np.concatenate([[0.0], np.cumsum((y.astype(np.float64) ** 2).sum(1))]); w, h = int(0.4 * R), int(0.1 * R); a = np.arange(0, max(1, len(y) - w), h); return (c[np.minimum(a + w, len(y))] - c[a]) / w
def loud(x, gate=18): m = heard(x); m = m[m > max(m.max(), 1e-12) * 10 ** (-gate / 10)]; return -0.691 + 10 * math.log10(max(float(m.mean()) if len(m) else 1e-12, 1e-12))
def lufs(x): m = heard(x); m = m[m > 1e-7]; return -0.691 + 10 * math.log10(float(m[m > m.mean() * 0.1].mean())) if len(m) else -99.0

LEVELS, ONE = {}, threading.Lock()
def level(p, mdir):
    """Of this instrument: which notes are louder than their neighbours (dB, for every key), and how long it takes to speak (seconds)."""
    key = f'{p.bank}:{p.program}'; f = os.path.join(mdir, f'level_{p.bank}_{p.program}.json')
    if key in LEVELS: return LEVELS[key]
    if not os.path.exists(f):
        from scipy.ndimage import gaussian_filter1d
        ks = list(range(24, 109)); m = mido.MidiFile(type=1, ticks_per_beat=TPB); tr = mido.MidiTrack(); m.tracks.append(tr); tr += [mido.MetaMessage('set_tempo', tempo=500000, time=0), mido.Message('control_change', channel=0, control=0, value=p.bank, time=0), mido.Message('program_change', channel=0, program=p.program, time=0), mido.Message('control_change', channel=0, control=91, value=0, time=0)]
        for k in ks: tr += [mido.Message('note_on', channel=0, note=k, velocity=80, time=0), mido.Message('note_off', channel=0, note=k, velocity=0, time=672), mido.MetaMessage('text', text='', time=768)]
        base = f[:-5]; m.save(base + '.mid'); Rd.synth(base + '.mid', base + '.wav'); x = Rd.load(base + '.wav'); os.remove(base + '.wav'); os.remove(base + '.mid'); L, T = [], []
        from scipy.signal import butter, sosfilt
        y = sosfilt(butter(2, 160, 'high', fs=R, output='sos'), x, axis=0); e = (y ** 2).sum(1)
        for i in range(len(ks)): q = e[int(i * 1.5 * R):int((i * 1.5 + 0.8) * R)]; w = np.convolve(q, np.ones(661) / 661, 'same'); L.append(10 * math.log10(q.mean() + 1e-12)); T.append(float(np.argmax(w > 0.25 * np.sort(w)[int(len(w) * 0.9)]) / R))
        L = np.array(L); ok = np.nonzero(L > L.max() - 50)[0]; L = L[ok[np.abs(np.arange(len(L))[:, None] - ok[None]).argmin(1)]]; d = L - gaussian_filter1d(L, 6.0, mode='nearest')      # keys outside its range are silent: they take the value of the last one that sounds
        json.dump({'db': {str(k): round(float(v), 2) for k, v in zip(ks, d)}, 'late': round(float(np.median([T[i] for i in ok if 12 <= i < 72] or [T[i] for i in ok])), 4)}, open(f, 'w'))
    q = json.load(open(f)); LEVELS[key] = ({int(k): v for k, v in q['db'].items()}, q['late']); return LEVELS[key]

def stem(s, p, mdir):
    """One instrument alone, once round. It is played twice and a little; the second time is taken, which carries the end of the first."""
    with ONE: even, late = ({}, 0.0) if p.drums else level(p, mdir)
    ahead = min(0.11, late * 0.75) if p.lead is None else p.lead; loop = s.n / R; tk = lambda sec: int(round(max(0.0, sec) * 2 * 960)); ev, chn = [], 9 if p.drums else 0; ns = []
    for k in (0, 1, 2):
        for t, l, pt, v in p.notes:
            a = k * loop + s.sec(t) - ahead
            if a < 2 * loop + 0.25: ns.append([a, k * loop + s.sec(t + l) - ahead * 0.5, pt, max(1, min(127, int(round(v * 10 ** (-max(-8, min(8, even.get(pt, 0) * p.even)) / 40)))))])
        ev += [(tk(k * loop + s.sec(t) - ahead * 0.5), 2, mido.Message('control_change', channel=chn, control=c, value=int(round(max(0, min(127, v))))) ) for t, c, v in p.cc if k < 2]
    last = {}
    for q in sorted(ns): (last[q[2]].__setitem__(1, min(last[q[2]][1], q[0] - 0.004)) if q[2] in last else None); last[q[2]] = q       # a key must be let go before it is struck again
    for a, b, pt, v in ns: ev += [(tk(a), 4, mido.Message('note_on', channel=chn, note=pt, velocity=v)), (max(tk(a) + 10, tk(b)), 3, mido.Message('note_off', channel=chn, note=pt, velocity=0))]
    head = ([] if p.drums else [mido.Message('control_change', channel=chn, control=0, value=p.bank)]) + [mido.Message('program_change', channel=chn, program=p.program), mido.Message('pitchwheel', channel=chn, pitch=int(p.cents * 40.96))] + [mido.Message('control_change', channel=chn, control=c, value=v) for c, v in ((7, 100), (10, p.pan), (91, p.reverb), (93, 0), (11, 112))]
    mf = mido.MidiFile(type=1, ticks_per_beat=960); tr = mido.MidiTrack(); mf.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=500000, time=0)); now = 0; tr += head
    for t, _, m in sorted(ev, key=lambda e: (e[0], e[1])): tr.append(m.copy(time=t - now)); now = t
    tr.append(mido.MetaMessage('end_of_track', time=max(0, tk(2 * loop + 0.3) - now))); f = os.path.join(mdir, f'{s.name}_{len(s.parts)}_{p.name}'.replace(' ', '_')); mf.save(f + '.mid')
    key = hashlib.sha1(open(f + '.mid', 'rb').read() + str(s.n).encode()).hexdigest()[:16]; c = os.path.join(mdir, 'played', key + '.npz'); os.makedirs(os.path.dirname(c), exist_ok=True)
    if os.path.exists(c): q = np.load(c); os.remove(f + '.mid'); os.utime(c); return q['x'].astype(np.float32) * float(q['g'])          # (what has been played is kept: a change costs one instrument)
    Rd.synth(f + '.mid', f + '.wav'); y = Rd.load(f + '.wav'); os.remove(f + '.wav'); os.remove(f + '.mid'); n, e = s.n, int(0.012 * R); y = np.vstack([y, np.zeros((max(0, 2 * n + e - len(y)), 2), np.float32)]); x = y[n:2 * n].copy(); w = np.linspace(0, 1, e)[:, None] ** 2; x[-e:] = x[-e:] * (1 - w) + y[n - e:n] * w
    g = float(np.abs(x).max()) / 32000 or 1e-9; np.savez(c, x=np.round(x / g).astype(np.int16), g=g); return x

def hall(n, secs, seed=7):
    """The big room: noise that dies away, the high notes first; left and right are two walls. Folded into the circle. Between 200 and 3000 Hz it gives back as much as it gets."""
    r = np.random.default_rng(seed); m = int(R * secs * 1.5); t = np.arange(m) / R; out = np.zeros((m, 2)); f = np.fft.rfftfreq(m, 1 / R)
    for lo, hi, k, a in ((90, 280, 0.95, 0.9), (280, 850, 1.0, 1.0), (850, 2600, 0.8, 0.95), (2600, 8000, 0.46, 0.8)):
        for c in (0, 1): out[:, c] += np.fft.irfft(np.fft.rfft(r.standard_normal(m)) * np.exp(-0.5 * (np.log2(np.maximum(f, 1) / math.sqrt(lo * hi)) / (math.log2(hi / lo) / 2.1)) ** 2), m) * a * 10 ** (-3 * t / (secs * k))
    out *= (1 - np.exp(-t / 0.018))[:, None]; pre = int(0.022 * R); out = np.vstack([np.zeros((pre, 2)), out]); ir = np.zeros((n, 2)); [np.add(ir[:min(n, len(out) - i)], out[i:i + n], out=ir[:min(n, len(out) - i)]) for i in range(0, len(out), n)]
    H = np.fft.rfft(ir, axis=0); g = np.fft.rfftfreq(n, 1 / R); return H / np.sqrt((np.abs(H[(g > 200) & (g < 3000)]) ** 2).mean(0))

def mix(s, mdir, solo=None):
    """All of them together, in float. -> the sum, and each instrument as it stands in it (for looking at)."""
    P = [p for p in s.parts if p.notes and (not solo or p.name in solo)]; bus, wet = np.zeros((s.n, 2)), np.zeros((s.n, 2)); f = np.fft.rfftfreq(s.n, 1 / R)[:, None]; seen = {}
    with ThreadPoolExecutor(2) as ex:
        for p, x in zip(P, ex.map(lambda p: stem(s, p, mdir), P)):
            if p.lp or p.hp: H = 1 / np.sqrt(1 + (f / (p.lp or 1e9)) ** 4) / np.sqrt(1 + ((p.hp or 1e-9) / np.maximum(f, 1e-6)) ** 4); x = np.fft.irfft(np.fft.rfft(x, axis=0) * H, s.n, axis=0)
            x = x * 10 ** ((p.db - 23 - loud(x)) / 20); bus += x; seen[p.name] = x.astype(np.float32)
            if p.hall: wet += x * p.hall
    if np.abs(wet).max() > 0: bus += np.fft.irfft(np.fft.rfft(wet, axis=0) * hall(s.n, s.room[0]), s.n, axis=0) * s.room[1]
    if s.shape: bus *= 10 ** (np.interp(np.arange(s.n) / R, [s.sec(b * s.bar16) for b, _ in s.shape], [d for _, d in s.shape]) / 20)[:, None]
    return bus, seen

def master(x, rms, ceiling=0.9):
    """To the loudness of its kind. The few peaks that would be too high are pressed down softly (looking ahead 4 ms, letting go in 90), round the circle too."""
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    f = np.fft.rfftfreq(len(x), 1 / R)[:, None]; x = np.fft.irfft(np.fft.rfft(x, axis=0) * (1 / np.sqrt(1 + (26 / np.maximum(f, 1e-6)) ** 6)), len(x), axis=0); g = 10 ** (rms / 20) / math.sqrt((x ** 2).mean())
    for _ in range(3):                                                       # (pressing makes it a little softer: turn up again)
        y = x * g; e = np.abs(y).max(1); w = int(0.004 * R); pad_ = int(0.5 * R); e = np.concatenate([e[-pad_:], e, e[:pad_]]); need = np.minimum(1, ceiling / np.maximum(e, 1e-9)); need = minimum_filter1d(need, 2 * w + 1); r = np.exp(-1 / (0.09 * R)); lg = np.log(need); idx = np.nonzero(lg < 0)[0]
        if len(idx): rel = np.zeros(len(lg)); cur = 0.0; lo = lg[::16].copy(); lo = np.minimum.reduceat(lg, np.arange(0, len(lg), 16)); r16 = r ** 16; out = np.empty(len(lo)); [out.__setitem__(i, cur := min(v, cur * r16)) for i, v in enumerate(lo)]; lg = np.minimum(np.repeat(out, 16)[:len(lg)], lg)
        gain = np.exp(uniform_filter1d(uniform_filter1d(lg, w), w))[pad_:-pad_]; y = y * gain[:, None]; now = 20 * math.log10(math.sqrt((y ** 2).mean()))
        if abs(now - rms) < 0.1: break
        g *= 10 ** ((rms - now) / 20)
    return np.clip(y, -0.97, 0.97), 20 * math.log10(g), float(-20 * np.log10(gain.min()))

# ================================================================================================ New York, 1997
@song
def newyork():
    # the blue hour. The trumpet asks, the vibraphone answers, and the answer always comes one beat before the question is over. With every move somebody presses the chess clock (high wood: you are thinking, low wood: it is).
    # The last time round the answer is there first, and only then the question
    s = Piece('newyork', 92, 36, '青い時間', seed=21); B4 = 64
    A, B, C = 'Gmadd9 | Gm7/F | Ebmaj7 | D7b9 | Cm9 | F9 | Bbmaj7 | Am7b5 D7b9', 'Ebmaj9 | F9/Eb | Dm7 | Gm9 | Cm9 | F9 | Bbmaj7 | Am7b5 D7b9', 'Gm9 | D7/F# | Gm7/F | Em7b5 | Ebmaj7 | D7b9 | Cm9 | D7b9'
    h = s.harm = prog(' | '.join(['Gmadd9 | Gm7/F | Ebmaj7 | D7b9', A, A, B, C])); L = lambda x: swing(line(x))
    tpt, vib = s.part('muted trumpet', MUTE, -3.5, 92, 127, hall=0.42, lp=5200), s.part('vibraphone', VIBES, -2.5, 38, 104, hall=0.16); bs = s.part('double bass', UPRIGHT, -4.5, 62, 44); br = s.part('brushes', BRUSH, -12.5, 66, 60, kit=True); clk = s.part('chess clock', 0, -17.5, 78, 8, kit=True)
    v2, va, vc = s.part('violins 2', VN2S, -11.5, 50, 104), s.part('violas', VLAS, -11.5, 74, 104), s.part('cellos', VCSS, -11.5, 84, 100); v1 = s.part('violins 1', VN1S, -0.5, 40, 110, hall=0.2); v1b = s.part('violins below', VN2, -6.5, 52, 104, hall=0.15); sol = s.part('solo cello', CELLO, -7, 80, 96, hall=0.2); cla = s.part('clarinet', CLARINET, -9.5, 72, 96); hp = s.part('harp', HARP, -13.5, 26, 100, hall=0.2); air = s.part('high violins', VN1S, -17.5, 44, 120, hall=0.5, lp=6000); vc2 = s.part('vibraphone chords', VIBES, -14, 34, 108, hall=0.2)

    # the first time: two questions, two answers
    q1, a1, q2, a2 = L('d5:4 | g5:6 f#5:2 g5:4 bb5:4 | a5:6 g5:2 d5:8'), L('bb4:4 | c5:6 bb4:2 a4:4 g4:4 | f#4:6 a4:2 c5:8'), L('d5:4 | eb5:6 d5:2 eb5:4 g5:4 | f5:6 eb5:2 c5:8'), L('a4:4 | bb4:6 a4:2 bb4:4 d5:4 | c5:6 a4:2 f#4:8')
    for i, (p, x) in enumerate(((tpt, q1), (vib, a1), (tpt, q2), (vib, a2))): sing(p, x, B4 + i * 32, 0, 80 if p is tpt else 84, 0.98 if p is tpt else 1.5, swell=p is tpt)
    low = line('d4:12 c4:4 | bb3:12 a3:4 | g3:8 bb3:8 | c4:8 a3:8 | g3:6 a3:2 bb3:4 c4:4 | d4:8 c4:8 | d4:12 c4:4 | eb4:8 d4:4 c4:4'); fall = line('g4:16 | f#4:16 | f4:16 | e4:16 | eb4:16 | d4:16 | eb4:8 d4:8 | c4:14 r:2')
    # the second time they know each other: the question reaches higher, a cello has begun to listen
    q3, a3, q4, a4 = L('d5:2 f#5:2 | g5:6 f#5:2 g5:4 bb5:4 | d6:6 c6:2 a5:8'), L('bb4:4 | c5:4 eb5:2 d5:2 c5:4 g4:4 | a4:6 c5:2 f#5:8'), L('a5:4 | g5:6 f5:2 eb5:4 g5:4 | a5:6 g5:2 eb5:8'), L('c5:4 | d5:6 c5:2 bb4:4 f5:4 | eb5:4 c5:2 a4:2 d5:8'); t = 3 * B4
    for i, (p, x) in enumerate(((tpt, q3), (vib, a3), (tpt, q4), (vib, a4))): sing(p, x, t + i * 32, 0, 86 if p is tpt else 88, 0.98 if p is tpt else 1.5, swell=p is tpt)
    sing(sol, low, t, 0, 80, 1.0)
    # the street opens: the strings have the tune, the trumpet is only an echo between the houses
    t = 5 * B4; tune = line('d5:4 | g5:8 f5:4 bb5:4 | a5:8 c6:4 a5:4 | f5:12 e5:4 | d5:8 g5:4 bb5:4 | d6:6 c6:2 bb5:4 g5:4 | c6:8 a5:4 f5:4 | a5:6 f5:2 d5:4 f5:4 | eb5:8 d5:8')
    sing(v1, tune, t, 0, 86, 1.02, arc=12); sing(v1b, tune, t, -12, 78, 1.02); sing(cla, tune, t, -12, 74, 0.98); sing(tpt, swing(line('r:8 a5:6 g5:2 | d5:12 r:4')), t + 32, 0, 64, 0.95); sing(tpt, swing(line('r:8 d6:6 c6:2 | a5:8 f#5:6 r:2')), t + 96, 0, 66, 0.95)
    ringing(hp, [q for q in h if t <= q[0] < t + 128], 50, 80, (0, 2, 3, 4, 5, 4, 3, 2), 2, 58); vib.expr(0, 112)
    # the answer comes before the question. Something goes down by half steps, and one high note does not move at all
    t = 7 * B4
    for i, (p, x) in enumerate(((vib, L('a4:4 | c5:6 bb4:2 a4:4 g4:4 | f#4:6 a4:2 c5:8')), (tpt, L('d5:4 | g5:6 a5:2 g5:4 bb5:4 | a5:6 g5:2 d5:8')), (vib, L('g4:4 | bb4:6 a4:2 bb4:4 d5:4 | c5:6 a4:2 f#4:8')), (tpt, L('d5:4 | eb5:6 d5:2 eb5:4 g5:4 | f#5:6 eb5:2 d5:8')))): sing(p, x, t + i * 32, 0, (74 if p is tpt else 80) - 3 * i, 0.98 if p is tpt else 1.5, swell=p is tpt)
    sing(sol, fall, t, 0, 70, 1.02, swell=0.6); hold(air, [(0, 48, 86), (48, 48, 86), (96, 32, 86)], t, 60); air.ride((28, -14), (31, 0), (34, -2), (36, -16)); hold(air, [(128, 32, 86)], 3 * B4 + 96, 40); air.ride((25, -30), (27, -22))

    # who holds the floor up
    walk(bs, h, 28, 48, 90, seed=5); parts = lead_voices(h, [(46, 60), (53, 67), (60, 74)], mind=[[(q.notes[i][0], q.notes[i][1], q.notes[i][2]) for i in range(len(q.notes))] for q in (tpt, vib, sol, v1)]); [hold(p, v, 0, 64) for p, v in zip((vc, va, v2), parts)]
    for p in (vc, va, v2): p.ride((0, -9), (4, -6), (8, -5), (12, -2), (19, 0), (20, -1), (25, 1), (28, -3), (32, -4), (36, -9))
    for b in [0, 1, 2, 3] + list(range(20, 28)): c = chord_at(h, b * 16); v = [p for p in tones(c, 62, 77)][-3:]; [vc2.note(b * 16 + 6.62 + (b % 2) * 4, 5, p, 62, 1.0) for p in v]; [vc2.note(b * 16, 6, p, 54, 1.0) for p in v[:2]] if b < 4 else None
    for b in range(36):
        ride = 12 <= b < 32; k = 0.8 if b < 4 else 1.0
        for q in range(4): br.note(b * 16 + q * 4, 4, 40 if q % 2 == 0 else 39, (44 if q % 2 == 0 else 34) * k); (br.note(b * 16 + q * 4, 3, RIDE, 30 if q % 2 == 0 else 40), br.note(b * 16 + q * 4 + 2.62, 1.3, RIDE, 24) if q % 2 else None) if ride else None
        for q in (1, 3): br.note(b * 16 + q * 4, 2, 44, 46 * k)
        if not ride: br.note(b * 16 + 6.62, 1.3, 38, 22); br.note(b * 16 + 14.62, 1.3, 38, 26)
        if b % 8 == 3 and b > 3: br.note(b * 16 + 12, 1, 38, 40); br.note(b * 16 + 13.33, 1, 38, 34); br.note(b * 16 + 14.66, 1, 38, 46)
    for i in range(36 * 4):                                                 # the clock does not swing, does not breathe and is never late
        w = (i + 1) // 8 % 2 ^ (i >= 28 * 4 - 1); clk.note(i * 4, 1, WOOD_LO if w else WOOD_HI, 84 if (i + 1) % 8 == 0 else 66, 1.0, False)
    for b in (3, 11, 19): gliss(hp, b * 16 + 8, 8, 55, 86, scale('g', 'minor') if b != 19 else scale('a#', 'major'), 50)
    hp.note(27 * 16 + 8, 8, 38, 60); hp.note(35 * 16, 8, 50, 44); hp.note(35 * 16 + 4, 8, 54, 40); hp.note(35 * 16 + 8, 8, 60, 38); hp.note(35 * 16 + 12, 3, 66, 34)
    return s


@song
def board():
    # sixty-four squares: eight bars of eight even steps. From bar to bar exactly one voice moves, by one square, and so the harmony goes round for ever and never comes home; a clarinet calls out every move.
    # Wherever the pizzicato leaves a square empty the celesta is standing on it already: on two in every bar, then on four, then on six. Before that, four bars in which it thinks
    s = Piece('board', 100, 36, '六十四のマス', seed=22); M = 16
    low, mid, top = [55, 55, 54, 54, 54, 54, 53, 53], [58, 58, 58, 59, 59, 57, 57, 58], [62, 63, 63, 63, 62, 62, 62, 62]; loop = 'Gm | Eb/G | Ebm/Gb | B/F# | Bm/F# | D/F# | Dm/F | Bb/F'
    h = s.harm = prog(' | '.join([loop, loop, loop, 'Gmadd9/D | Gmadd9/D | Gm7/D | Cm/D', loop])); at = (0, 8 * M, 16 * M, 28 * M); still = 24 * M
    piz, mar, cel = s.part('pizzicato', VLAP, -3, 52, 64), s.part('marimba', MARIMBA, -10, 70, 60), s.part('celesta', CELESTA, -2.5, 78, 104, hall=0.25); glo = s.part('glockenspiel', GLOCK, -17, 90, 110, hall=0.3)
    cla, bcl = s.part('clarinet', CLARINET, -6.5, 40, 100, hall=0.2), s.part('bassoon', BASSOON, -12, 36, 96, hall=0.15); lo, cb = s.part('cellos', VCS, -9.5, 80, 88), s.part('basses', CBS, -6.5, 66, 80); chor = [s.part(n, p, -12.5, pan, 104, hall=0.15) for n, p, pan in (('cellos high', VCSS, 78), ('violas', VLAS, 66), ('violins 2', VN2S, 50))]
    air, gl = s.part('high violins', VN1S, -14.5, 42, 120, hall=0.5, lp=6500), s.part('glass', GLASS, -17, 90, 118, hall=0.5); tick = s.part('ticking', 0, -20, 64, 20, kit=True); timp = s.part('timpani', TIMP, -9, 60, 88); cym = s.part('cymbal', CYMS, -17, 70, 90, kit=True); hn = s.part('horns', HORN, -9.5, 94, 104, hall=0.25); tr = s.part('tremolo', VLAT, -15, 58, 100)

    keep = (set(range(8)), {0, 1, 3, 4, 6, 7}, {0, 2, 5, 7}, {2, 5})                                                                        # the squares the strings hold in each round
    c2 = 'd5 g5 bb5 g5 gb5 eb5 f#5 b5 d6 b5 a5 f#5 f5 a5 bb5 f5'.split(); c3 = 'd5 g5 bb5 a5 g5 bb5 eb6 d6 bb5 eb6 gb6 f6 d#6 b5 f#5 g#5 b5 d6 f#6 e6 d6 a5 f#5 e5 f5 a5 d6 c6 bb5 f5 d5 c5'.split()
    c4 = 'g5 d5 g5 bb5 a5 g5 bb5 g5 bb5 eb6 d6 bb5 eb6 bb5 eb6 gb6 f6 eb6 d#6 b5 f#5 b5 g#5 f#5 d6 b5 d6 f#6 e6 d6 a5 f#5 a5 d6 b5 a5 d6 a5 f5 a5 c6 a5 bb5 f5 d5 f5 c5 d5'.split()
    for r, t0 in enumerate(at):
        k = 0; cs = [None, c2, c3, c4][r]
        for b in range(8):
            q = [low[b], mid[b], top[b], low[b] + 12, mid[b] + 12, top[b] + 12]; t = t0 + b * M
            for i, o in enumerate((0, 2, 1, 3, 2, 4, 3, 2)):
                if i in keep[r]: piz.note(t + i * 2, 2, q[o], 88 if i == 0 else 76, 0.8, False); mar.note(t + i * 2, 2, q[o], 78 if i == 0 else 62, 0.7, False)
                else: n = pit(cs[k]); k += 1; nx = min([j for j in range(i + 1, 17) if j % 8 not in keep[r]]) - i; cel.note(t + i * 2, nx * 2, n, 80 + (6 if i in (0, 4) else 0) + (n - 78) * 0.4, 1.5, False); (glo.note(t + i * 2, nx * 2, n + 12, 58, 1.2, False) if r == 3 and i in (0, 3, 6) else None)
            if r != 0: [p.note(t, M, v, 62, 1.02) for p, v in zip(chor, (low[b], mid[b], top[b]))] if r != 2 else [p.note(t, M, v, 66, 1.02) for p, v in zip(chor, (low[b], mid[b], top[b] + 12))]
            if r == 3: [hn.note(t, M, v, 66, 0.98) for v in (low[b], mid[b])]; hn.hair(t, t + 9, -5, 0); hn.hair(t + 9, t + 15.5, 0, -6); [tr.note(t, M, v + 12, 60, 1.0) for v in (mid[b], top[b])]
            for j in ((0, 8), (0, 8), (0, 4, 8, 12), (0, 2, 6, 8, 10, 14))[r]: lo.note(t + j, 2, low[b] - 12, 84 if j == 0 else 70, 0.9); cb.note(t + j, 2, low[b] - 24 if low[b] - 24 > 28 else low[b] - 12, 84 if j == 0 else 70, 0.9)
            if r == 3: timp.note(t, 4, low[b] - 12, 74 + b * 2); timp.note(t + 12, 2, low[b] - 12, 48 + b * 2); timp.note(t + 14, 2, low[b] - 12, 56 + b * 2)
            v, was = [(low, 7), (top, 0), (low, 1), (mid, 2), (top, 3), (mid, 4), (low, 5), (mid, 6)][b]                                      # the voice that has just moved, and where from
            if r in (1, 2, 3): up = 0 if r == 1 else 12; [p.note(t, 10 if r == 1 else 7, v[b] + u, w, 0.98) for p, u, w in ((cla, up, 78), (bcl, up - 12, 70)) if r > 1 or p is cla]; nv, nw = [(low, 7), (top, 0), (low, 1), (mid, 2), (top, 3), (mid, 4), (low, 5), (mid, 6)][(b + 1) % 8]; (cla.note(t + 12, 4, nv[b] + up, 66, 0.98), cla.hair(t, t + 9, 0.5, -4), cla.hair(t + 12, t + 16, -4, 0)) if b < 7 or r == 1 else None
        for i in range(64): tick.note(t0 + i * 2, 1, 33, 74 if i % 8 == 0 else 46 if i % 2 == 0 else 34, 1.0, False)
        tick.note(t0, 2, 34, 60, 1.0, False)
    # the long high notes: each time another one of the three voices, up where it is cold; the last time two of them
    for t0, v, up in ((0, top, 24), (at[1], low, 36), (at[2], mid, 36), (at[3], top, 24), (at[3], low, 36)): [air.note(t0 + b * M, M, v[b] + up, 58, 1.03) for b in range(8)]
    # it thinks: everything stands still but the clock, and somebody asks last night's question again
    [air.note(still, 64, p, 56, 1.0) for p in (86, 91)]; [gl.note(still + i * 32, 32, p, 60, 1.05) for i in (0, 1) for p in ((62, 69, 74) if i == 0 else (62, 67, 75))]; sing(cel, line('r:12 d6:4 | g6:6 f#6:2 g6:4 bb6:4 | a6:6 g6:2 d6:8 | eb6:16'), still, 0, 74, 1.7)
    for i in range(16): cb.note(still + i * 4, 3, 38, 52 + i * 1.6, 0.9); lo.note(still + i * 4, 3, 50, 46 + i * 1.6, 0.9)
    for i in range(64): (tick.note(still + i, 1, 33, (54 if i % 4 == 0 else 26 + i // 5), 1.0, False) if i % 2 == 0 or i >= 32 else None)
    roll(timp, still + 40, 24, 38, 16, 70); swell_cym(cym, still + 44, still + 64, 20, 104); [chor[i].note(still + 48, 16, p, 60, 1.0) for i, p in enumerate((55, 60, 63))]; bcl.note(still + 32, 30, 50, 60, 1.0); bcl.hair(still + 32, still + 62, -8, 0)
    piz.ride((0, -3), (8, 0), (24, 0), (28, 0), (35, 1), (36, -2)); cb.ride((0, -6), (8, -3), (16, 0), (24, -3), (28, 1), (35, 2), (36, -5)); lo.ride((0, -6), (8, -3), (16, 0), (24, -3), (28, 1), (35, 2), (36, -5)); [c.ride((8, -6), (16, -2), (24, -4), (28, 1), (35, 1.5), (36, -6)) for c in chor]; air.ride((0, -8), (8, -3), (16, -1), (24, -4), (28, 0), (36, -4))
    return s


def block(notes, pr, n):
    """The same line in n parallel voices, the chord hanging below it like a comb. Where the line leaves the chord, the whole comb slides with it."""
    def comb(p, c):
        pcs = {(c[0] + i) % 12 for i in c[1]} | ({(c[0] + (10 if 3 in c[1] else 9)) % 12} if len(c[1]) == 3 else set()); v, q = [p], p - 2
        while len(v) < n: (v.append(q) if q % 12 in pcs and v[-1] - q >= 2 else None); q -= 1
        return v, p % 12 in pcs
    out, nxt = [[] for _ in range(n)], None
    for t, l, p in reversed(sorted(notes)):
        v, ok = comb(p, chord_at(pr, t))
        if not ok and nxt: v = [x + p - nxt[0] for x in nxt]
        nxt = v if ok else nxt; [o.append((t, l, x)) for o, x in zip(out, v)]
    return [sorted(o) for o in out]

@song
def boss3():
    # everything at once: one riff, first by itself, then in two, in four voices that all do the same thing side by side; later one more in every bar until there are eight. In the middle the horns remember who they are fighting for,
    # and at the end their song goes straight through all eight
    s = Piece('boss3', 160, 56, 'ぜんぶ同時に', seed=23); M = 16; I, T1, T2, H, S, F, O = [x * M for x in (0, 4, 12, 20, 36, 44, 52)]
    th = 'Gm | Gm | Cm | D7 | Gm | Eb | Cm D7 | Gm'; he = 'Bb | Gm7 | Eb | F | Bb | Gm | Cm7 F7 | Bb | Db | Bbm7 | Gb | Ab | Eb | Cm7 | Am7b5 | D7'; st = 'Gm | Gm | Gm/F | Gm/F | Ebmaj7 | Ebmaj7 | D7sus4 | D7'
    h = s.harm = prog(' | '.join(['Gm | Gm/F | Eb | D7', th, th, he, st, th, 'Gm | Gm/F | Eb | D7']))
    riff = line('r:2 g4:2 f#4:2 g4:2 bb4:3 a4:3 g4:2 | d5:2 r:2 d5:2 c5:2 bb4:3 a4:3 g4:2 | r:2 c5:2 b4:2 c5:2 eb5:3 d5:3 c5:2 | f#5:2 r:2 f#5:2 eb5:2 d5:3 c5:3 a4:2 | r:2 g4:2 f#4:2 g4:2 bb4:3 d5:3 g5:2 | g5:2 r:2 f5:2 eb5:2 d5:3 eb5:3 bb4:2 | c5:2 eb5:2 d5:2 c5:2 a4:2 d5:2 c5:2 f#4:2 | g4:4 r:12')
    V = [s.part(n, p, d, pan, r, hall=0.06) for n, p, d, pan, r in (('trumpet 1', TRUMPET, -4, 76, 70), ('trumpet 2', TRUMPET, -7.5, 98, 72), ('clarinet', CLARINET, -8, 30, 74), ('violins 2', VN2, -7.5, 46, 76), ('trombone 1', TROMBONE, -8, 90, 72), ('violas', VLA_, -9, 62, 76), ('trombone 2', TROMBONE, -9, 108, 72), ('bassoon', BASSOON, -10, 20, 74))]
    xyl, mar = s.part('xylophone', XYLO, -7, 34, 66), s.part('marimba', MARIMBA, -11, 24, 60); hn, v1 = s.part('horns', HORN, -2, 92, 92, hall=0.18), s.part('violins 1', VN1, -4.5, 42, 84, hall=0.1); vc, cb = s.part('cellos', CELLO, -9, 70, 62), s.part('basses', CBS, -7, 62, 56); tb = s.part('tuba', TUBA, -10, 58, 64)
    piz = s.part('pizzicato', PIZZ, -14, 50, 60); timp, kit, cym = s.part('timpani', TIMP, -8.5, 64, 74), s.part('drums', 0, -6.5, 64, 46, kit=True), s.part('plates', ORCH, -13, 72, 86, kit=True); hp = s.part('harp', HARP, -14, 30, 90); rl = s.part('cymbal', CYMS, -14, 78, 84, kit=True); cho = s.part('horns below', HORN, -9.5, 100, 92, hall=0.15); clk = s.part('chess clock', 0, -20, 74, 20, kit=True)

    # the riff: one voice, two, four
    b8 = block(riff, prog(th), 8); short = lambda x: 0.72 if x <= 2 else 0.86
    def run(v, notes, at, vel, up=0): [v.note(at + t, l, p + up, vel + (8 if t % 16 == 0 else 5 if l == 3 else 0), short(l)) for t, l, p in notes]
    run(V[0], b8[0], T1, 92); run(xyl, cut(riff, 64, 128, 64), T1, 74, 12)
    for i in range(4): run(V[i], b8[i] if i != 1 else b8[2], T2, 94 - i * 2) if i in (0, 1) else run(V[i], cut(b8[1 if i == 2 else 3], 64, 128, 64), T2, 90)
    run(xyl, riff, T2, 82, 12); run(V[4], cut(b8[4], 64, 128, 64), T2, 80)
    fill = line('r:4 d5:1 eb5:1 f#5:1 g5:1 a5:1 bb5:1 c6:1 d6:1 eb6:1 d6:1 c6:1 a5:1'); [run(xyl, fill, x + 7 * M, 84) for x in (T1, F)]; run(xyl, line('r:4 f5:1 g5:1 a5:1 bb5:1 c6:1 d6:1 eb6:1 f6:1 g6:1 a6:1 bb6:1 c7:1'), T2 + 7 * M, 82)

    # in more and more voices: one more in every bar
    cell = cut(riff, 0, 32) ; order = [None, 0, 3, 2, 4, 5, 1, 7]; c8 = block(cell, prog('Gm | Gm'), 8)
    for b in range(8):
        a = (b % 2) * M; part_ = lambda k: cut(c8[k], a, a + M)
        run(xyl, part_(0), S + b * M, 76 + b * 2, 12); run(mar, part_(0), S + b * M, 72 + b * 2)
        for j in range(1, b + 1): run(V[order[j]], part_(order[j]), S + b * M, 74 + b * 3)
    run(V[6], cut(c8[6], M, 2 * M), S + 7 * M, 92)
    # all eight, and the song through the middle of them
    for i in range(8): run(V[i], b8[i], F, 96 if i == 0 else 88)
    run(xyl, riff, F, 90, 12)
    song_ = line('d4:6 g4:6 a4:4 | bb4:12 a4:4 | g4:6 c5:6 bb4:4 | a4:12 f#4:4 | d4:6 g4:6 a4:4 | bb4:10 d5:6 | c5:6 bb4:6 a4:4 | g4:16'); sing(hn, song_, F, 0, 100, 1.0, swell=0.4); sing(v1, song_, F, 24, 92, 1.02, swell=0.5); sing(cho, song_, F, -12, 88, 1.0, swell=0.4)
    # one after the other down the row, then together
    for i, v in enumerate((xyl, V[0], V[1], V[2], V[3], V[4], V[5], V[6])): run(v, cut(c8[0 if i < 4 else 4], 0, M), O + i * 2, 92 - i, 12 if i == 0 else 0)
    for i in range(8): run(V[i], [(t, l, p) for t, l, p in b8[i] if 48 <= t < 64], O + M * 2 - 48 + 0, 92); run(V[i], [(0, 3, b8[i][-1][2]), (3, 3, b8[i][-1][2]), (6, 2, b8[i][-1][2] + 1), (8, 4, b8[i][-1][2] - 1)], O + 3 * M, 98)

    # the horns: the old song, wide awake. The riff keeps cutting in where they breathe
    s1 = line('f4:6 bb4:6 c5:4 | d5:12 c5:4 | bb4:6 eb5:6 d5:4 | c5:12 a4:4 | f4:6 bb4:6 c5:4 | d5:10 f5:6 | eb5:6 d5:6 c5:4 | bb4:14 r:2'); s2 = line('ab4:6 db5:6 eb5:4 | f5:12 eb5:4 | db5:6 gb5:6 f5:4 | eb5:12 c5:4 | bb4:6 eb5:6 f5:4 | g5:10 bb5:6 | a5:6 g5:6 eb5:4 | d5:14 r:2')
    sing(hn, s1, H, 0, 96, 1.0, swell=0.5); sing(hn, [(t, l, p if p < 78 else p - 12) for t, l, p in s2], H + 8 * M, 0, 96, 1.0, swell=0.5); sing(V[0], s2, H + 8 * M, 0, 84, 0.97, swell=0.5); sing(v1, s2, H + 8 * M, 12, 88, 1.02, swell=0.6); sing(cho, under_line(s1, prog(he)), H, 0, 78, 1.0, swell=0.4)
    for b, x in ((1, 'r:6 bb4:2 a4:2 bb4:2 d5:2 c5:2'), (3, 'r:6 c5:2 b4:2 c5:2 eb5:2 d5:2'), (5, 'r:4 d5:2 c#5:2 d5:2 f5:3 eb5:3'), (7, 'r:2 bb4:2 a4:2 bb4:2 d5:3 f5:3 bb5:2')): run(V[0], line(x), H + b * M, 70); run(V[1], line(x), H + b * M, 62, -5 if b != 3 else -4); run(xyl, line(x), H + b * M, 70, 12)
    vio = lead_voices(prog(he), [(55, 67), (60, 72), (65, 79)], mind=[s1]);
    for k, (p, v) in enumerate(((V[5], vio[0]), (V[3], vio[1]))): [p.note(H + t + i * 2, 2, q + (12 if (i // 2) % 2 and k else 0), 72 - (i % 2) * 10, 0.8) for t, l, q in v for i in range(int(l // 2))]
    ringing(v1, prog(he)[:9], 65, 90, (0, 1, 2, 3, 4, 3, 2, 1), 2, 60, H, 1.0, 6); gliss(hp, H - 8, 8, 55, 89, scale('a#', 'major'), 78); gliss(hp, H + 8 * M - 8, 8, 56, 90, scale('c#', 'major'), 74); gliss(hp, F - 8, 8, 55, 91, scale('g', 'harm'), 80)

    # the engine under it
    for st_, ln, c in h:
        r = 28 + (c[2] - 28) % 12; hero = H <= st_ < S; w = [0, 0, 12, 0, 10 if 11 not in c[1] else 12, 0, 7, 6 if 3 in c[1] and c[2] == c[0] else 7]
        if c[2] != c[0]: w = [0, 0, 12, 0, 12, 0, 2, 0]
        for i in range(ln // 2): vc.note(st_ + i * 2, 2, r + 12 + w[i % 8], 98 if i % 4 == 0 else 84, 0.72); (cb.note(st_ + i * 2, 2, r + (w[i % 8] if w[i % 8] in (0, 12) and not hero else 0), 96 if i % 4 == 0 else 82, 0.78) if not (S <= st_ < S + 4 * M and i % 4) else None)
        if hero or st_ >= F and st_ < O: tb.note(st_, ln - 1, r if r > 30 else r + 12, 84, 0.95)
        elif not S <= st_ < S + 4 * M: [tb.note(st_ + t, 2, r if r > 30 else r + 12, 82, 0.8) for t in (0, 6, 12) if t < ln]
        if T1 <= st_ < H or st_ >= F: [piz.note(st_ + k + 2, 2, p, 78, 0.5) for k in range(0, ln, 4) for p in tones(c, 57, 71)[:3]]
        a, b = 38 + (c[2] - 38) % 12, 38 + (c[2] + 7 - 38) % 12
        if not S <= st_ < S + 4 * M: [timp.note(st_ + t, 3, q, v) for t, q, v in ((0, a, 100), (6, a, 78), (12, b, 86)) if t < ln]
    for x, n in ((I, 4), (T1, 8), (T2, 8), (S + 4 * M, 4), (F, 8), (O, 4)): clkv = [clk.note(x + i * 4, 1, WOOD_HI if i % 4 else WOOD_LO, 84 if i % 4 == 0 else 66, 1.0, False) for i in range(n * 4)]
    for i in range(64): clk.note(S + i, 1, WOOD_HI, 70 if i % 4 == 0 else 34, 1.0, False)
    drum(kit, I, 4, (KICK, 'X.....X.X.....X.', 96), (HAT, 'X.x.X.x.X.x.X.x.', 52), (TOM1, '......x.......x.', 80), (SNARE, '............x.xx', 60)); drum(kit, T1, 8, (KICK, 'X..x..x.X.....x.', 98), (SNARE, '....X..o....X..o', 88), (HAT, 'X.x.X.x.X.x.X.x.', 54)); drum(kit, T2, 8, (KICK, 'X..x..x.X..x..x.', 100), (SNARE, '....X..o.o..X..x', 94), (RIDE, 'X.x.X.x.X.x.X.x.', 56), (HAT, '....x.......x...', 60))
    drum(kit, H, 16, (KICK, 'X.....x...X.....', 94), (SNARE, '........X.....oo', 92), (RIDE, 'X...x...X...x...', 58)); drum(kit, H + 8 * M, 8, (SNARE, 'o.ooo.ooo.ooo.oo', 60), (KICK, '......x.....x...', 70)); drum(kit, S, 4, (HAT, 'x.x.x.x.x.x.x.x.', 44)); drum(kit, S + 4 * M, 4, (KICK, 'X...X...X...X...', 92), (HAT, 'x.x.x.x.x.x.x.x.', 52), (SNARE, 'o...o...o...o...', 64))
    drum(kit, F, 8, (KICK, 'X..x..x.X..x..x.', 102), (SNARE, '....X..o.o..X..x', 98), (RIDE, 'X.x.X.x.X.x.X.x.', 58), (HAT, '....x.......x...', 62)); drum(kit, O, 3, (KICK, 'X..X..X.X..X..X.', 98), (SNARE, '....X.......X.xx', 92), (HAT, 'x.x.x.x.x.x.x.x.', 52)); [kit.note(O + 3 * M + t, 2, k, v) for t, k, v in ((0, KICK, 110), (0, SNARE, 100), (3, KICK, 104), (3, SNARE, 96), (6, SNARE, 90), (8, KICK, 108), (8, SNARE, 104))]
    for x in (T2, H, H + 8 * M, F, O): cym.note(x, 10, 57, 100, 1.0); roll(kit, x - 8, 8, SNARE, 44, 104) if x != O else None
    for x in (I, T1, S + 4 * M): cym.note(x, 8, 57, 78, 1.0)
    [roll(kit, O + 3 * M + 12 + i, 1, k, 70 + i * 10, 80 + i * 10) for i, k in enumerate((TOM3, TOM2, TOM1, 43))]; [swell_cym(rl, x - 24, x, 26, 110) for x in (H, F)]; roll(timp, F - 16, 16, 38, 40, 110); roll(timp, H - 8, 8, 41, 50, 100); roll(timp, H + 15 * M, 16, 38, 46, 100)
    s.shape = [(0, 2.5), (4, 2.5), (12, 1.5), (20, 0.8), (36, 0), (36.2, 2.5), (43, 0.5), (44, 0), (52, 0), (52.2, 2), (56, 2.5)]; vc.ride((0, -1), (36, -1), (36.02, -6), (40, -3), (44, 0), (56, 0)); cb.ride((0, 0), (36, 0), (36.02, -5), (40, -2), (44, 0), (56, 0)); hn.expr(0, 112)
    return s


# ================================================================================================ Menlo Park, 1998
def uke(c):
    """How a hand really holds this chord on the four strings of a ukulele (g' c' e' a'), as near to the nut as it can."""
    import itertools
    pcs = [(c[0] + i) % 12 for i in c[1]]; need = {pcs[1]} | ({pcs[3]} if len(pcs) > 3 else {pcs[0]}); best = None
    for f in itertools.product(range(6), repeat=4):
        v = [s + x for s, x in zip((67, 60, 64, 69), f)]; q = {p % 12 for p in v}
        if q <= set(pcs) and need <= q: k = sum(f) + 3 * (len(pcs[:4]) - len(q & set(pcs[:4]))) + (max(f) - min([x for x in f if x] or [0])) * 1.5; best = min(best or (99, None), (k, v))
    return sorted(best[1])
def strum(part, t, c, up=False, vel=70, l=3, spread=0.085):
    v = uke(c); v = v[::-1] if up else v; [part.note(t + i * spread, l, p, vel - (6 if up else 0) - i * 1.5, 1.0) for i, p in enumerate(v if not up else v[:3])]

SUN = 'c5:2 f5:2 a5:6 g5:2 d5:4 | c5:2 d5:2 f5:4 a5:8 | d5:2 g5:2 bb5:6 a5:2 e5:4 | d5:2 e5:2 g5:4 bb5:8 | c6:6 a5:2 e5:4 g5:4 | f#5:2 a5:2 c6:6 a5:2 f#5:4 | g5:2 bb5:2 a5:2 g5:2 d5:4 f5:4 | e5:10 r:6'
@song
def menlo():
    # a street without a shadow, everybody whistles the same tune. In one bar of every eight one of them is missing: first the ukulele, then the whistler himself (the second voice goes on singing its thirds to nobody), then the bass.
    # The last note of the tune is always missing: it stops on the step before the door
    s = Piece('menlo', 104, 40, '影のない通り', seed=24); M = 16; A, A2, B, A3, E = [x * M for x in (4, 12, 20, 28, 36)]
    a = 'F6 | Dm7 | Gm7 | C7 | Am7 | D7 | Gm7 | C9sus4'; vamp = 'Bbmaj7 | Am7 | Gm7 | C9sus4'; h = s.harm = prog(' | '.join([vamp, a, a, 'Db6 | Ab/C | Ebm7 | Bbm7 | Dbmaj7 | Am7b5 D7 | Gm7 | C9sus4', a, vamp])); tune = swing(line(SUN))
    fl, cl = s.part('flute', FLUTE, -1.5, 52, 92, hall=0.08), s.part('clarinet', CLARINET, -8, 84, 84); gk = s.part('glockenspiel', GLOCK, -11.5, 96, 104, hall=0.15); uk, gt = s.part('ukulele', UKE, -4.5, 40, 56, loose=0.7), s.part('guitar', NYLON, -10.5, 90, 70); bs = s.part('double bass', UPRIGHT, -5, 64, 40)
    pz = s.part('pizzicato', VN2P, -11, 46, 76); vh = s.part('violins high', VN1S, -11, 38, 100, hall=0.15); v1, v2, va, vc = s.part('violins 1', VN1S, -3, 42, 96, hall=0.1), s.part('violins 2', VN2S, -13, 52, 96), s.part('violas', VLAS, -13, 74, 96), s.part('cellos', VCSS, -8, 82, 92, hall=0.08); tm = s.part('tambourine', 0, -15, 76, 50, kit=True); sh = s.part('shaker', 0, -21, 50, 40, kit=True); bn = s.part('bassoon', BASSOON, -14, 78, 70); hp = s.part('harp', HARP, -13, 30, 96); pc = s.part('piccolo', PICCOLO, -11, 58, 96)
    out = lambda q, b: [n for n in q if not (b * M - 0.5 <= n[0] < (b + 1) * M - 0.5)]                                                       # somebody has been taken out of bar b

    sing(fl, tune, A, 0, 86, 0.94, swell=0.5); sing(fl, out(tune, 4), A2, 0, 88, 0.94, swell=0.5); two = under_line(line(SUN), prog(a)); sing(cl, swing(two), A2, 0, 78, 0.94, swell=0.4)
    sing(fl, tune, A3, 0, 92, 0.94, swell=0.5); sing(pc, cut(tune, 0, 4 * M), A3, 12, 78, 0.9, swell=0.3); sing(cl, out(swing(two), 2), A3, 0, 82, 0.94, swell=0.4); sing(pc, cut(tune, 5 * M, 7.5 * M, 5 * M), A3, 12, 78, 0.9, swell=0.3)
    # bright little bells in every breath the tune takes
    for x, v in ((A, 62), (A2, 66), (A3, 70)):
        sing(gk, swing(line('r:16 | r:8 f6:2 a6:2 c7:4 | r:16 | r:8 g6:2 bb6:2 d7:4 | r:4 e7:4 r:4 c7:4 | r:4 c7:4 r:4 a6:4 | r:8 d7:4 bb6:4 | r:4 g6:2 bb6:2 d7:4 r:4')), x, 0, v, 1.5, swell=0)
    # the same five notes, twice as slow, in a key where the light is wrong
    slow = line('ab4:4 db5:4 f5:8 | eb5:12 bb4:4 | bb4:4 eb5:4 gb5:8 | f5:12 c5:4 | c5:4 f5:4 ab5:8 | g5:8 f#5:8 | f5:4 d5:4 bb4:4 d5:4 | e5:14 r:2'); sing(v1, slow, B, 0, 86, 1.02, arc=12); sing(vh, slow, B, 12, 74, 1.02); sing(vc, slow, B, -12, 80, 1.02); sing(cl, line('r:4 ab4:4 db5:4 ab4:4 | r:4 c5:4 bb4:4 ab4:4 | r:4 gb4:4 bb4:4 gb4:4 | r:4 f4:4 ab4:4 f4:4 | r:4 ab4:4 c5:4 f4:4 | r:4 eb4:4 r:4 c4:4 | r:4 bb4:4 f4:4 bb4:4 | r:4 bb4:4 c5:4 d5:4'), B, 0, 66, 0.98, swell=0)
    sing(fl, swing(line('r:16 | r:8 g5:2 ab5:2 c6:4 | r:16 | r:8 ab5:2 bb5:2 f6:4 | r:16 | r:8 a5:2 c6:2 d6:4 | r:16 | r:4 g5:2 a5:2 bb5:2 d6:2 e6:2 g6:2')), B, 0, 74, 0.92, swell=0.3); sing(gk, swing(line('f6:2 ab6:2 c7:4 r:8 | r:16 | bb6:2 db7:2 eb7:4 r:8 | r:16 | c7:2 f7:2 ab7:4 r:8 | r:16 | d7:2 bb6:2 f6:4 r:8 | r:16')), B, 0, 60, 1.5, swell=0)
    # the last time a cello remembers how it went on
    sing(vc, line('f4:8 e4:4 d4:4 | c4:12 d4:4 | bb3:8 a3:4 g3:4 | bb3:8 c4:4 d4:4 | e4:8 g4:8 | f#4:8 e4:4 d4:4 | bb3:4 d4:4 f4:8 | e4:12 r:4'), A3, 0, 82, 1.0); sing(vc, line('a3:16 | f3:12 a3:4 | bb3:16 | g3:12 bb3:4 | c4:16 | a3:16 | d4:8 bb3:8 | g3:14 r:2'), A2, 0, 66, 1.0)
    # it is taken apart: every time one note fewer
    for x, n in ((0, 5), (1, 4), (2, 3), (3, 2)): q = swing(line('c5:2 f5:2 a5:6 g5:2 d5:4'))[:n]; [p.note(E + x * M + t, l, k + u, v, 1.4 if p is gk else 0.95) for t, l, k in q for p, u, v in ((gk, 12, 68), (fl, 0, 72))]
    sing(gk, swing(line('r:4 d6:2 f6:2 a6:8 | r:4 c6:2 e6:2 g6:8 | r:4 bb5:2 d6:2 f6:8 | r:4 d6:2 f6:2 g6:4 bb6:4')), 0, 0, 58, 1.5, swell=0)

    # the porch: ukulele, guitar, bass and a tambourine, much too well-humoured
    gone = lambda p, b: (p is uk and b == 9) or (p is gt and b == 9) or (p is bs and b == 26)
    for b in range(40):
        q = [c for st, ln, c in h if b * M <= st < b * M + M]; at = lambda t: q[0] if t < 8 or len(q) == 1 else q[1]; t0, full = b * M, 12 <= b < 36; end = b >= 36
        if not gone(uk, b):
            for t, up, v, l in (((0, 0, 84, 3.6), (4, 0, 70, 2.4), (6.67, 1, 60, 3.4), (10.67, 1, 72, 1.2), (12, 0, 76, 2.4), (14.67, 1, 60, 1.1)) if not end else ((0, 0, 66, 7.4), (8, 0, 54, 7.4))): strum(uk, t0 + t, at(t), up, v + (4 if full else 0), l, 0.085 if not end else 0.3)
        if not gone(gt, b): ringing(gt, [(t0, 16, at(0))] if len(q) == 1 else [(t0, 8, q[0]), (t0 + 8, 8, q[1])], 53, 77, (0, 2, 3, 1, 2, 4, 3, 2) if not end else (0, None, 2, None, 3, None, 2, None), 2, 64 if not end else 52)
        c0, c1 = at(0), at(8); low = lambda n: 34 + (n - 34) % 12; r = low(c0[2]); f5 = [n for n in (r - 5, r + 7, r - 6, r + 6) if n % 12 in {(c0[0] + i) % 12 for i in c0[1]}]; r2 = low(c1[2]) if len(q) > 1 else f5[0] if f5 else r; n2 = low(chord_at(h, ((b + 1) % 40) * M)[2])
        if not gone(bs, b): bs.note(t0, 7, r, 90, 0.9); bs.note(t0 + 8, 5, r2, 80, 0.9); (bs.note(t0 + 12, 3, r, 62, 0.8), bs.note(t0 + 14.67, 1.2, n2 + (1 if b % 2 else -1), 70, 0.9)) if not end else None
        if not end: [tm.note(t0 + k, 2, TAMB, v, 1.0) for k, v in ((4, 74 if full else 64), (12, 74 if full else 64), (6.67, 34), (14.67, 34), (0, 26), (8, 26))]; [sh.note(t0 + i * 4 + k, 1, 82, v, 1.0) for i in range(4) for k, v in ((0, 56), (2.67, 38))]
        else: tm.note(t0, 2, TAMB, 40, 1.0)
        if full and not B <= t0 < A3: [pz.note(t0 + t, 2, p, 74, 0.7) for t in (4, 12) for p in tones(at(t), 62, 78)[:3]]; bn.note(t0, 6, r + 12, 70, 0.85); bn.note(t0 + 8, 6, r2 + 12, 66, 0.85)
    pads = lead_voices(h, [(55, 67), (62, 74)], mind=[cut(line(SUN), 0, 999, A2), cut(line(SUN), 0, 999, A3), later(slow, B)]); [hold(p, [q for q in v if q[0] >= A2 or q[0] < A], 0, 62) for p, v in zip((va, v2), pads)]; [p.ride((0, -8), (3, -6), (4, -30), (11.9, -30), (12, -5), (20, 0), (28, 0), (36, -3), (40, -8)) for p in (va, v2)]
    gliss(hp, B - 6, 6, 60, 87, scale('c#', 'major'), 66); gliss(hp, A3 - 8, 8, 58, 89, scale('f', 'major'), 72); [hp.note(E + i * M + 8 + k, 8, p, 50) for i, c in enumerate(('d4 f4 a4 bb4', 'c4 e4 g4 a4', 'bb3 d4 f4 a4', 'c4 f4 bb4 d5')) for k, p in enumerate(pit(x) for x in c.split())]
    s.shape = [(0, 1), (4, 1.5), (12, 0), (36, 0), (38, 2), (40, 1)]
    return s


@song
def pages():
    # thousands of pages on threads. Three harps, each with its own patience (every third, every fourth, every fifth sixteenth), so that they meet only by chance. A music box looks for the whistling tune of the street outside: its five notes come
    # from wherever, a step too high, a tritone too narrow, too slow - and once, in the middle, both it and the cello stand on the very notes of the street
    s = Piece('pages', 66, 24, 'つながりの森', seed=25, room=(3.8, 1.0)); M = 16
    h = s.harm = prog('Dm9 | Dm9 | Bbmaj7#11 | Bbmaj7#11 | Gm9 | Gm9 | Am7 | Am7 | Fmaj9 | Fmaj9 | Ebmaj7#11 | Ebmaj7#11 | Dm9 | Dm9 | Bm7b5 | Bm7b5 | Bbmaj7 | Bbmaj7 | Gm6 | Gm6 | Dm7/A | Dm7/A | A7sus4 | A7b9')
    vc, vn = s.part('solo cello', CELLO, -1.5, 70, 100, hall=0.5), s.part('solo violin', VIOLIN, -8.5, 44, 104, hall=0.6, lp=7000); box = s.part('music box', MUSICBOX, -3.5, 56, 100, hall=0.6); cel = s.part('celesta', CELESTA, -14, 88, 110, hall=0.7)
    hps = [s.part(f'harp {i + 1}', HARP, -9, p, 100, hall=0.6, lp=7500) for i, p in enumerate((18, 64, 110))]; gl, wa = s.part('glass', GLASS, -10, 64, 110, hall=0.8, lp=7000), s.part('warm pad', WARM, -16, 64, 100, hall=0.3); st = [s.part(n, q, -13, p, 110, hall=0.35) for n, q, p in (('cellos', VCSS, 82), ('violas', VLAS, 72), ('violins 2', VN2S, 48), ('violins 1', VN1S, 40))]; cb = s.part('basses', CBSS, -6.5, 66, 90, hall=0.2)

    song_ = line('r:16 | r:16 | r:4 a3:8 d4:4 | e4:10 d4:2 a3:4 | bb3:8 d4:4 f4:4 | a4:10 g4:2 d4:4 | e4:8 g4:4 e4:4 | c4:12 r:4 | r:4 c4:8 f4:4 | a4:10 g4:2 d4:4 | g4:12 f4:4 | d4:12 r:4 | r:4 a3:8 d4:4 | f4:8 e4:4 a4:4 | b4:6 a4:6 f4:4 | d4:12 b3:4 | bb3:12 d4:4 | f4:12 a4:4 | g4:12 e4:4 | d4:8 bb3:8 | a3:8 d4:4 f4:4 | e4:8 d4:8 | d4:16 | c#4:10 r:6'); sing(vc, song_, 0, 0, 80, 1.02, arc=11, swell=1.1)
    sing(vn, line('r:8 c6:8 | e6:6 d6:2 a5:8 | r:4 bb5:4 a5:8 | g5:14 r:2 | r:8 e6:8 | d6:6 c6:2 a5:8 | f5:12 a5:4 | b5:14 r:2'), 8 * M, 0, 64, 1.02, swell=1.0)
    # the five notes: (when, which, how long the first ones are: it runs down and is wound up again)
    for t, q, st_, v in ((6, 'a5 d6 f6 e6 a5', (2, 2, 6, 2, 4), 74), (35, 'd6 g6 bb6 a6 e6', (2, 2, 5, 2, 4), 70), (55, 'a5 e6 d6', (2, 3, 6), 62), (70, 'd6 g6 bb6 a6', (2, 2, 6, 6), 72), (101, 'g5 c6 e6 d6 a5', (2, 2, 2, 3, 5), 66), (120, 'c6 f6', (2, 4), 60),
                        (132, 'c6 f6 a6 g6 d6', (2, 2, 6, 2, 4), 86), (150, 'c6 f6 a6 g6 d6', (2, 2, 6, 2, 4), 80), (170, 'bb5 eb6 g6 f6 c6', (2, 2, 6, 2, 4), 74), (187, 'd6 a6', (2, 5), 60), (199, 'a5 d6 f6 e6 a5', (2, 2, 3, 3, 4), 70), (222, 'f5 b5 d6 c6 a5', (2, 2, 6, 2, 4), 72), (243, 'f6 b6 d7', (3, 3, 6), 60),
                        (261, 'f5 bb5 d6 c6 g5', (2, 2, 6, 2, 4), 68), (291, 'd6 g6 bb6 a6 e6', (2.2, 2.4, 3, 3.6, 6), 66), (326, 'a5 d6 f6 e6', (2.4, 2.8, 3.6, 7), 60), (358, 'e6 a6', (3, 6), 54)):
        for n, l in zip(q.split(), st_): box.note(t, l, pit(n), v, 1.8, False); (cel.note(t + 0.05, l, pit(n) + 12 if pit(n) < 84 else pit(n), v - 14, 1.6, False) if 128 <= t < 170 else None); t += l
    # the threads
    for i, (p, k, lo, hi, o) in enumerate(((hps[0], 3, 65, 86, (0, 2, 1, 3, 2, 4, 3)), (hps[1], 4, 60, 77, (0, 1, 3, 2, 4)), (hps[2], 5, 72, 93, (4, 2, 3, 1, 2, 0)))):
        n = 0
        for t in range(i, 384, k):
            c = chord_at(h, t); pool = tones(c, lo, hi); b = t // M; dens = 1 if 8 <= b < 16 else 0.75 if 2 <= b < 22 else 0.55
            if s.rng.random() < dens: p.note(t, k, pool[o[n % len(o)] % len(pool)], 58 + (8 if t % 16 == 0 else 0) + s.rng.random() * 10, 2.2)
            n += 1
    v = lead_voices(h, [(48, 60), (55, 67), (62, 74), (69, 81)], mind=[song_]); [hold(p, q, 0, 60, 1.04) for p, q in zip(st, v)]; [hold(gl, by(q, 12), 0, 58, 1.05) for q in v[1:]]; [hold(wa, q, 0, 56, 1.05) for q in v[:2]]
    for p in st: p.ride((0, -14), (2, -9), (7, -5), (8, -1), (12, 0), (16, -2), (20, -5), (24, -14))
    gl.ride((0, 0), (8, -2), (10.5, 1), (12, 0), (16, -2), (22, 0), (24, 0)); wa.ride((0, -2), (8, 0), (16, 0), (24, -2))
    for t, ln, c in prog('D | D | Bb | Bb | G | G | A | A | F | F | Eb | Eb | D | D | B | B | Bb | Bb | G | G | A | A | A | A')[::2]: r = 28 + (c[2] - 28) % 12; cb.note(t, 32, r + (12 if r < 31 else 0), 62, 1.0); cb.hair(t, t + 10, -5, 0); cb.hair(t + 10, t + 31, 0, -7); (hps[1].note(t, 8, r + 12 if r + 12 >= 36 else r + 24, 66, 2.0), hps[1].note(t + 1, 8, r + 24, 50, 2.0)) if t else None
    s.shape = [(0, 1.2), (2, 0.5), (7, -0.5), (8.5, 0.8), (12, 0.8), (16, 0), (20, 0.3), (24, 1.2)]
    return s


def cells(c, near, key):
    """The five notes of the street on any chord: fifth, root, third, second and the sixth below (that is where it slips through)."""
    r = min([p for p in range(near - 6, near + 7) if p % 12 == c[0]], key=lambda p: abs(p - near)); sc = [p for p in range(r - 14, r + 14) if p % 12 in key]; i = sc.index(r); return [sc[i + k] for k in (-3, 0, 2, 1, -2)]

@song
def boss4():
    # the street's five notes have become a paw: five sixteenths against bars of sixteen, so that it touches another place every time, until it finds the one that gives way. Then everything stops, for as long as it takes to breathe in, and it jumps
    s = Piece('boss4', 148, 56, 'みつけた', seed=26); M = 16; I, A, A2, B, C, A3, E = [x * M for x in (0, 4, 12, 20, 36, 44, 52)]
    a = 'Dm | Dm/F | Gm | A7 | F | Bb C | A7b9 | Dm'; b = 'Dm | C7 | F | Gm | Eb | F7 | Bb Gm6 | A7 | Dm | C7 | F/A | Bb | Gm | Dm/A | Em7b5 A7 | A7'
    h = s.harm = prog(' | '.join(['Dm | Dm | Gm | A7', a, a, b, 'Dm | Dm | Bb | Bb | Gm6 | Gm6 | A7b9 | A7', a, 'Dm | Bb | Em7b5 | A7'])); nat, har, eb = {2, 4, 5, 7, 9, 10, 0}, {2, 4, 5, 7, 9, 10, 1}, {3, 5, 7, 9, 10, 0, 2}
    key = lambda c: har if 1 in {(c[0] + i) % 12 for i in c[1]} else eb if 3 in {(c[0] + i) % 12 for i in c[1]} else nat
    bn, cl, fl = s.part('bassoon', BASSOON, -2, 70, 60), s.part('clarinet', CLARINET, -5, 44, 66), s.part('piccolo', PICCOLO, -9, 54, 80); mar, xy = s.part('marimba', MARIMBA, -5.5, 36, 56, loose=0.6), s.part('xylophone', XYLO, -7.5, 88, 60, loose=0.6)
    p1, p2, p3 = s.part('pizzicato 1', VN2P, -9, 48, 64), s.part('pizzicato 2', VLAP, -9, 76, 64), s.part('pizzicato low', CBP, -4.5, 64, 50); v1, v2, va = s.part('violins 1', VN1, -2.5, 40, 80, hall=0.1), s.part('violins 2', VN2, -9, 50, 76), s.part('violas', VLA_, -9, 74, 76); vc, cb = s.part('cellos', CELLO, -8.5, 80, 60), s.part('basses', CBS, -7, 64, 56)
    t1, hn, tb, tu = s.part('trumpets', TRUMPET, -4, 80, 76, hall=0.08), s.part('horns', HORN, -5.5, 94, 86, hall=0.12), s.part('trombones', TROMBONE, -9.5, 104, 74, hall=0.08), s.part('tuba', TUBA, -10, 60, 64); tim, kit, orc = s.part('timpani', TIMP, -8, 62, 76), s.part('drums', 0, -7, 64, 44, kit=True), s.part('plates', ORCH, -13, 70, 80, kit=True); blk = s.part('wood', 0, -15, 40, 50, kit=True); tr = s.part('tremolo', VN2T, -11, 56, 90, hall=0.15); rl = s.part('cymbal', CYMS, -14, 76, 80, kit=True)

    def jump(at, sym, v=100, l=1.8, big=True):                              # it jumps: everybody, short, and then nobody
        c = ch(sym); ts = tones(c, 57, 81); lo = 26 + (c[2] - 26) % 12
        for p, q in ((t1, ts[-4:-1]), (hn, ts[:3]), (v2, ts[2:5]), (va, ts[:2]), (v1, [ts[-1] + 0])): [p.note(at, l, x, v - 4, 0.9) for x in q]
        [p.note(at, l, lo + k, v, 0.9) for p, k in ((tb, 24), (tb, 12), (vc, 12), (cb, 0 if lo > 27 else 12), (tu, 0 if lo > 27 else 12))]; tim.note(at + 0.04, 2, 38 + (c[2] - 38) % 12, v - 4); xy.note(at, 2, ts[-1] + 12 if ts[-1] < 80 else ts[-1], v - 8); p3.note(at, 2, lo + 12, v)
        kit.note(at + 0.08, 2, KICK, v - 2); kit.note(at, 2, SNARE, v - 12); (orc.note(at, 5, 57, v - 6), kit.note(at + 0.16, 1, TOM3, v - 16)) if big else None
    def paw(part, t0, bars, near, v, up=0, gaps=True, acc=16):              # five, five, five and a hole; or without holes, round and round
        k = 0
        for i in range(bars * M):
            t = t0 + i; c = chord_at(h, t % (56 * M)); q = i % M
            if gaps and q == 15: k = 0; continue
            n = (q if gaps else i) % 5; part.note(t, 1, cells(c, near, key(c))[n] + up, v + (acc if n == 0 else 0) - (4 if n in (2, 4) else 0), 0.9)
    skip = lambda q, *w: [n for n in q if not any(a_ <= n[0] < b_ for a_, b_ in w)]

    # (nobody there) two notes on tiptoe, a paw, and a leap
    jump(I, 'Dm', 104); jump(I + 3 * M + 12, 'A7', 92, big=False); tip = line('r:8 d3:2 r:2 a2:2 r:2 | d3:2 r:2 f3:2 r:2 r:8 | g2:2 r:2 bb2:2 r:2 d3:2 r:2 r:4 | a2:2 bb2:2 b2:2 c3:2 c#3:2 r:6'); [p.note(I + t, l, n + u, v, 0.7) for t, l, n in tip for p, u, v in ((bn, 0, 74), (p3, -12 if n - 12 >= 28 else 0, 82), (p2, 12, 66))]
    for t, near, v in ((M + 8, 74, 52), (2 * M + 11, 79, 58)): [(mar.note(I + t + i, 1, n, v + 4 * i, 0.9), cl.note(I + t + i, 1, n, v - 4 + 3 * i, 0.8)) for i, n in enumerate(cells(chord_at(h, I + t), near, nat))]
    for i in range(3 * 4 + 2): blk.note(I + 4 + i * 4, 1, 76 if i % 2 else 77, 56 if i % 2 else 70, 1.0, False)

    tune = line('d3:2 r:2 a3:2 d4:2 f4:3 e4:1 bb3:2 r:2 | a3:2 r:2 g3:2 r:2 f3:2 e3:2 d3:2 r:2 | d3:2 r:2 bb3:2 d4:2 g4:3 f4:1 c#4:2 r:2 | a3:2 r:2 c#4:2 r:2 e4:3 g4:1 e4:2 r:2 | f3:2 r:2 c4:2 f4:2 a4:3 g4:1 d4:2 r:2 | bb3:2 r:2 d4:2 r:2 g3:2 r:2 e4:2 r:2 | e3:2 g3:2 bb3:2 c#4:2 e4:2 g4:2 bb4:2 g4:2 | a4:2 r:14'); sh = lambda p, q, at, v, u=0: [p.note(at + t, l, n + u, v + (8 if t % 16 == 0 or l == 3 else 0), 0.62 if l == 2 else 0.85) for t, l, n in q]
    # on tiptoe: the bassoon, and the paw under the table
    sh(bn, tune, A, 88); sh(p3, [q for q in tune if q[2] < 60], A, 74, -12); paw(mar, A, 7, 69, 56, 0); [(p1.note(st + t, 1.5, p, 66, 0.7)) for st, ln, c in h if A <= st < A + 7 * M for t in range(2, ln, 4) for p in tones(c, 62, 74)[:3]]
    for i in range(7 * 8): blk.note(A + i * 2, 1, 76 if i % 4 else 77, 64 if i % 4 == 0 else 40, 1.0, False)
    [p3.note(A + 7 * M + t, 2, 38, 88, 0.7) for t in (0,)]; tim.note(A + 7 * M, 3, 38, 84); jump(A + 7 * M + 9, 'A7', 98); [xy.note(A + 7 * M + 12 + i, 1, p, 70 + i * 6) for i, p in enumerate((69, 73, 76, 81))]
    # it has company
    sh(cl, tune, A2, 88, 12); sh(v2, tune, A2, 84, 12); sh(bn, tune, A2, 82); paw(xy, A2, 7, 69, 62, 12); paw(mar, A2, 7, 69, 60); paw(p2, A2, 7, 57, 70)
    for b_ in range(7):
        c = chord_at(h, A2 + b_ * M); lo = 28 + (c[2] - 28) % 12; [(p3.note(A2 + b_ * M + t, 2, lo + (12 if lo < 36 else 0) + k, 88, 0.8), cb.note(A2 + b_ * M + t, 2, lo, 84, 0.8)) for t, k in ((0, 0), (5, 0), (10, 7 if 3 in c[1] or 7 in c[1] else 0))]; tim.note(A2 + b_ * M, 2, 38 + (c[2] - 38) % 12, 82); tim.note(A2 + b_ * M + 10, 2, 38 + (c[2] - 38) % 12, 68)
        if b_ % 2: [(t1.note(A2 + b_ * M + t, 1.4, p, 82, 0.8), hn.note(A2 + b_ * M + t, 1.4, p - 12, 76, 0.8)) for t in (5, 10) for p in tones(chord_at(h, A2 + b_ * M + t), 62, 76)[-2:]]
        [p1.note(A2 + b_ * M + t, 1.5, p, 72, 0.7) for t in (4, 12) for p in tones(chord_at(h, A2 + b_ * M + t), 62, 76)[:3]]
    jump(A2 + 7 * M, 'Dm', 92, big=False); jump(A2 + 7 * M + 7, 'A7', 104); run = scale('d', 'harm'); up = [p for p in range(69, 94) if p % 12 in har][:7]; [(xy.note(A2 + 7 * M + 9 + i, 1, p, 70 + 5 * i), v1.note(A2 + 7 * M + 9 + i, 1, p, 80 + 4 * i)) for i, p in enumerate(up)]

    # out into the open, as fast as the legs will go: the five notes in full length, over the same five running
    big = line('a4:4 d5:4 f5:8 | e5:12 bb4:4 | a4:4 c5:4 a5:8 | g5:12 d5:4 | bb4:4 eb5:4 g5:8 | f5:12 c5:4 | bb4:4 d5:4 f5:4 e5:4 | c#5:4 e5:4 a5:8 | a4:4 d5:4 f5:8 | e5:12 bb5:4 | a5:8 c6:8 | bb5:12 a5:4 | g5:4 d5:4 g5:4 bb5:4 | a5:12 f5:4 | e5:4 g5:4 bb5:4 c#6:4 | a5:10 r:6')
    sing(t1, big, B, 0, 92, 0.98, swell=0.4); sing(hn, cut(big, 0, 8 * M), B, 0, 88, 0.98, swell=0.4); sing(hn, under_line(cut(big, 8 * M, 16 * M), prog(b)), B, 0, 88, 0.98, swell=0.4); sing(v1, cut(big, 8 * M, 16 * M, 8 * M), B, 12, 92, 1.0, swell=0.4); sing(v1, cut(big, 0, 8 * M), B, 12, 84, 1.0, swell=0.4); sing(cl, under_line(cut(big, 0, 8 * M), prog(b)), B, 0, 80, 0.98)
    paw(mar, B, 15, 69, 66, 0, False); paw(xy, B + 8 * M, 7, 69, 66, 12, False); q = lead_voices(prog(b), [(55, 67), (62, 74)], mind=[big]); [p.note(B + t + i * 2, 2, n, 84 - (i % 2) * 12 + (8 if i % 8 == 0 else 0), 0.8) for p, v in zip((va, v2), q) for t, l, n in v for i in range(int(l // 2)) if t + i * 2 < 15 * M]
    for st, ln, c in prog(b):
        lo = 28 + (c[2] - 28) % 12; t0 = B + st
        if st < 15 * M: [(vc.note(t0 + i * 2, 2, lo + 12 + (0, 0, 12, 0, 7, 0, 12, 7)[i % 8] if (c[0] + 7 - c[2]) % 12 == 7 else lo + 12 + (12 if i % 4 == 2 else 0), 98 if i % 4 == 0 else 84, 0.75), cb.note(t0 + i * 2, 2, lo, 96 if i % 4 == 0 else 82, 0.8)) for i in range(ln // 2)]; tu.note(t0, ln - 1, lo + (12 if lo < 31 else 0), 82, 0.95); [tb.note(t0, ln - 1, p, 78, 0.95) for p in tones(c, 48, 62)[:2]]; tim.note(t0, 3, 38 + (c[2] - 38) % 12, 96); tim.note(t0 + 6, 2, 38 + (c[2] - 38) % 12, 72) if ln > 8 else None
    jump(B + 15 * M, 'A7', 104, 3); jump(B + 15 * M + 5, 'A7', 100, 1.6, False); jump(B + 15 * M + 10, 'A7', 106, 1.6)

    # hold your breath. It walks past. It stops
    hide = line('r:4 d3:2 r:2 r:4 a2:2 r:2 | d3:2 r:6 f3:2 r:6 | bb2:2 r:2 r:4 f3:2 r:6 | r:16 | g2:2 r:6 bb2:2 r:6 | e3:2 r:14 | a2:2 bb2:2 b2:2 c3:2 c#3:2 d3:2 eb3:2 e3:2 | f3:2 f#3:2 g3:2 g#3:2 a3:2 r:6'); [p.note(C + t, l, n + u, v + (t > 95) * (t - 96) * 0.8, 0.7) for t, l, n in hide for p, u, v in ((p3, -12 if n >= 40 else 0, 74), (p2, 12, 58), (bn, 0, 52))]
    for t, near, p, v in ((8, 74, cl, 64), (M + 9, 50, bn, 74), (2 * M + 6, 70, mar, 54), (4 * M + 9, 67, cl, 60), (5 * M + 1, 79, mar, 50)): [p.note(C + t + i, 1 if i < 4 else 3, n, v + 3 * i, 0.9) for i, n in enumerate(cells(chord_at(h, C + t), near, nat))]
    jump(C + 2 * M + 13, 'Bb', 84, 1.4, False); jump(C + 5 * M + 9, 'Gm6', 92, 1.4, False); [blk.note(C + i * 4, 1, 76 if i % 2 else 77, 60 if i % 2 == 0 else 44, 1.0, False) for i in range(24) if i // 4 != 3]; [tr.note(C + 4 * M, 4 * M - 4, p, 70, 1.0) for p in (69, 70)]; tr.ride((36, -20), (40, -20), (42, -9), (43.7, 4), (44, -20))
    [(xy.note(C + 7 * M + i, 1, p, 60 + 4 * i), v1.note(C + 7 * M + i, 1, p, 76 + 3 * i), fl.note(C + 7 * M + i, 1, p + 12 if p < 84 else p, 70 + 3 * i)) for i, p in enumerate([p for p in range(69, 100) if p % 12 in har][:12])]; roll(tim, C + 6 * M, 28, 33 + 12, 34, 100); swell_cym(rl, C + 5 * M + 12, C + 7 * M + 12, 20, 96); jump(C + 7 * M + 12, 'A7', 104, 1.2)

    # found you
    sh(t1, tune, A3, 96, 12); sh(v1, tune, A3, 98, 24); sh(cl, tune, A3, 88, 12); sh(bn, tune, A3, 88); sh(vc, tune, A3, 92); sh(tb, tune, A3, 80); paw(xy, A3, 7, 69, 68, 12); paw(mar, A3, 7, 69, 66); paw(p2, A3, 7, 57, 74); paw(p1, A3, 7, 69, 70); sing(hn, line('f4:12 e4:4 | d4:8 f4:8 | g4:12 bb4:4 | a4:12 g4:4 | a4:12 c5:4 | bb4:8 c5:8 | c#5:8 e5:8 | d5:2 r:14'), A3, 0, 90, 0.97, swell=0.5)
    for b_ in range(7):
        t0 = A3 + b_ * M; [(cb.note(t0 + i * 2, 2, 28 + (chord_at(h, t0 + i * 2)[2] - 28) % 12, 96 if i % 4 == 0 else 82, 0.8), va.note(t0 + i * 2, 2, tones(chord_at(h, t0 + i * 2), 57, 69)[0], 84 - (i % 2) * 12, 0.8), v2.note(t0 + i * 2, 2, tones(chord_at(h, t0 + i * 2), 62, 74)[1], 84 - (i % 2) * 12, 0.8)) for i in range(8)]; c = chord_at(h, t0); [tim.note(t0 + t, 2, 38 + (c[2] - 38) % 12, v) for t, v in ((0, 98), (5, 76), (10, 86))]; tu.note(t0, 7, 28 + (c[2] - 28) % 12 + (12 if (c[2] - 28) % 12 < 3 else 0), 84); c = chord_at(h, t0 + 8); tu.note(t0 + 8, 7, 28 + (c[2] - 28) % 12 + (12 if (c[2] - 28) % 12 < 3 else 0), 80)
    jump(A3 + 7 * M, 'Dm', 104); jump(A3 + 7 * M + 6, 'Dm', 92, 1.4, False); jump(A3 + 7 * M + 11, 'A7', 106)
    # and down all the stairs
    for b_, near in ((0, 74), (1, 70), (2, 64)):
        t0 = E + b_ * M
        for i in range(16): n = cells(chord_at(h, t0), near, key(chord_at(h, t0)))[i % 5] ; [p.note(t0 + i, 1, n + u, v + (16 if i % 5 == 0 else 0), 0.9) for p, u, v in ((mar, 0, 70), (xy, 12, 70), (p1, 0, 80), (p2, -12 if n >= 62 else 0, 80))]
        c = chord_at(h, t0); lo = 28 + (c[2] - 28) % 12; [([p.note(t0 + t, 2, x, 92, 0.85) for p, x in ((tb, lo + 24), (vc, lo + 12), (cb, lo), (tu, lo if lo > 30 else lo + 12))], tim.note(t0 + t, 2, 38 + (c[2] - 38) % 12, 94), [t1.note(t0 + t, 1.6, x, 84, 0.85) for x in tones(c, 62, 76)[-2:]], [hn.note(t0 + t, 1.6, x, 84, 0.85) for x in tones(c, 55, 67)[-2:]]) for t in (0, 5, 10)]
    jump(E + 3 * M, 'A7', 106); jump(E + 3 * M + 5, 'A7b9', 100, 1.6, False); jump(E + 3 * M + 10, 'A7', 108, 1.4)

    drum(kit, A, 7, (KICK, 'X.........x.....', 74), (HAT, '..x...x...x...x.', 44)); drum(kit, A2, 7, (KICK, 'X....x....x.....', 92), (HAT, 'x.x.x.x.x.x.x.x.', 50), (SNARE, '....x..o....x...', 70)); drum(kit, B, 15, (KICK, 'X.....x.X....x..', 98), (SNARE, '....X..o.o..X..o', 94), (RIDE, 'X.x.X.x.X.x.X.x.', 56)); drum(kit, A3, 7, (KICK, 'X....X....X..x..', 102), (SNARE, '....X..o....X.oo', 96), (HAT, 'xoxoxoxoxoxoxoxo', 54)); drum(kit, E, 3, (KICK, 'X....X....X.....', 104), (SNARE, 'X....X....X.xoxx', 92))
    for x in (B, B + 8 * M, A3, E): orc.note(x, 10, 57, 96, 1.0)
    roll(kit, B - 6, 6, SNARE, 50, 100); roll(kit, B + 8 * M - 8, 8, SNARE, 50, 104); s.shape = [(0, 0.5), (4, 3), (11.4, 3), (12, 1.5), (19, 1), (20, 0), (36, 0), (36.3, 2.5), (43.6, 1.5), (44, 0), (56, 0.5)]
    return s


# ================================================================================================ Mountain View, 2017
ROUND = 'g5:8 c5:4 | d5:8 f5:4 | eb5:4 g5:4 c6:4 | a5:12 | c6:8 ab5:4 | bb5:4 g5:4 eb5:4 | f5:4 eb5:4 c5:4 | d5:8 b4:4'                    # the tune that everybody looks at (it is danced to in boss5)
@song
def view():
    # one chord, held for a minute and a half; now and then one of its notes moves by the smallest step there is. A piano puts single notes into it, and each of them has a mirror on the other side: at first it is an echo.
    # Then it comes sooner. Then at the same time. And in the end the mirror plays first
    s = Piece('view', 54, 20, '止まった午後', seed=27, room=(4.6, 1.0)); M = 16
    pn, mi, ce = s.part('piano', PIANO, -2.5, 50, 100, hall=0.75, loose=1.5), s.part('mirror', SOFTPF, -9, 104, 100, hall=1.0, lp=5000), s.part('celesta', CELESTA, -17, 108, 110, hall=1.0); dr = s.part('heart', BIGDRUM, -9, 64, 70, hall=0.35); hn = s.part('horn', HORN, -13, 88, 110, hall=0.9, lp=2600)
    V = [s.part(n, p, d, pan, 100, hall=0.35) for n, p, d, pan in (('basses', CBSS, -9.5, 66), ('cellos', VCSS, -10, 82), ('cellos 2', VCSS, -11, 76), ('violas', VLAS, -10, 70), ('violins 2', VN2S, -10, 50), ('violins 1', VN1S, -10.5, 42), ('high violins', VN1S, -12, 36))]; aah = s.part('choir', CHOIR, -14, 64, 120, hall=0.6)
    # what each desk holds: (from bar, note). In twenty bars there are a dozen steps
    keep = (((0, 39), (18, 38)), ((0, 46), (6.25, 47), (8, 48), (14, 46)), ((0, 55),), ((0, 62), (18.5, 62)), ((0, 65), (12.25, 66), (14.5, 65)), ((0, 70), (6, 71), (8.5, 72), (14.25, 70)), ((0, 79), (10, 81), (16, 79)))
    for (p, q), n, w in zip(zip(V, keep), (3, 5, 4, 6, 5, 7, 4), (0, 2, 5, 1, 4, 3, 6)):
        for (b0, k), (b1, _) in zip(q, q[1:] + ((20, 0),)):
            t = b0
            while t < b1: u = min(b1, t + 4 + (w % 3) * 0.5); u = b1 if b1 - u < 1.5 else u; p.note(t * M, (u - t) * M, k, 62, 1.06, False); t = u
        [p.expr(t, 112 * 10 ** ((-3 + 3 * math.cos(2 * math.pi * (n * t / 320 - w / 7))) / 40)) for t in np.arange(0, 320, 1.0)]
    # the tune, eight notes at a time, a whole bar of the dance on every half bar here
    f = lambda sp: [(t * 2 / 3, l * 2 / 3, p) for t, l, p in line(sp, 12)]
    parts = [(1, 4, f('g5:8 c5:4 | d5:8 f5:4 | eb5:4 g5:4 c6:4 | a5:12')), (6, 2, f('c6:8 g5:4 | b5:4 g5:4 eb5:4 | f5:8 d5:4 | b4:12')), (11, 0, f('g5:8 c5:4 | d5:8 f5:4 | eb5:4 g5:4 c6:4 | a5:12 | c6:12 | f#5:4 a5:8')), (16, -3, f('g5:8 c5:4 | d5:8 f5:4 | eb5:4 g5:4 r:4 | r:12'))]
    for i, (b, late, q) in enumerate(parts):
        for t, l, p in q: pn.note(b * M + t, l, p, 74 - (4 if i == 3 else 0) + (p - 74) * 0.5, 1.6); mi.note(b * M + t + late, l, p + (12 if p < 80 else 0), 62, 1.6); (ce.note(b * M + t + late, l, p + 12 if p < 80 else p, 56, 1.6) if i > 0 else None)
    for t, p, v in ((M + 0, 51, 54), (6 * M, 43, 50), (11 * M, 48, 58), (11 * M + 16, 43, 50), (13 * M + 8, 50, 54), (16 * M, 51, 50)): pn.note(t, 14, p, v, 1.3); pn.note(t + 0.15, 14, p - 12, v - 8, 1.3)
    # the heart, every few bars. It is not in time with anything
    for t in (0, 3 * M + 9, 5 * M + 4, 9 * M + 7, 10 * M + 11, 15 * M + 2, 18 * M + 13): dr.note(t, 6, 36, 78, 1.0, False); dr.note(t + 1.9, 6, 36, 60, 1.0, False)
    sing(hn, line('r:16 | bb3:8 c4:8 | d4:16'), 7 * M, 0, 60, 1.0); sing(hn, line('d4:8 c4:8 | bb3:16'), 14 * M, 0, 60, 1.0)
    for b, ps in ((4, (70, 74)), (9, (72, 77)), (12.5, (69, 78)), (18, (70, 74))): [aah.note(b * M, 2 * M, p, 60, 1.0) for p in ps]; aah.hair(b * M, (b + 1) * M, -16, 0); aah.hair((b + 1) * M, (b + 1.95) * M, 0, -18)
    return s


@song
def boss5():
    # the theatre: eight spotlights in a row from left to right. In each of them, one after the other, somebody begins the same dance, eight bars after the one before: a round for eight voices over a bass that goes down the stairs for ever.
    # Four different phrases fit on top of each other (a: the tune, b: walking, c: running, d: looking down from above). In the middle the lights go out
    s = Piece('boss5', 168, 80, '八つの灯', seed=28, bar16=12); M = 12; I, F, N, G, E = [x * M for x in (0, 8, 40, 44, 76)]
    gr = 'Cm | G7/B | Cm7/Bb | F/A | Ab | Eb/G | Dm7b5/F | G7'; g1, g2 = prog(gr, 12), moved(prog(gr, 12), 0, 2); h = s.harm = [q for k in range(5) for q in moved(g1, k * 96)] + prog('Cm/G | Abmaj7 | Bm7b5/A | A7', 12); h = s.harm = s.harm[:40] + moved(s.harm[40:], N) + [q for k in range(4) for q in moved(g2, G + k * 96)] + moved(prog('Dm | Dm7b5/Ab | G7 | G7', 12), E)
    a = line(ROUND, 12); b = line('eb5:4 d5:4 c5:4 | b4:4 c5:4 d5:4 | c5:4 d5:4 eb5:4 | c5:4 d5:4 f5:4 | ab5:4 g5:4 f5:4 | g5:4 bb5:4 g5:4 | ab5:4 g5:4 f5:4 | g5:4 f5:4 d5:4', 12)
    c = line('c6:2 b5:2 c6:2 g5:2 eb5:2 g5:2 | f5:2 g5:2 ab5:2 f5:2 d5:2 g5:2 | g5:2 ab5:2 bb5:2 g5:2 eb5:2 g5:2 | c6:2 d6:2 c6:2 a5:2 f5:2 c6:2 | eb6:2 d6:2 c6:2 bb5:2 c6:2 eb6:2 | eb6:2 d6:2 eb6:2 g5:2 bb5:2 eb6:2 | c6:2 d6:2 c6:2 bb5:2 ab5:2 d6:2 | b5:2 c6:2 d6:2 b5:2 g5:2 f5:2', 12); d = line('eb6:12 | d6:12 | c6:8 bb5:4 | c6:12 | c6:12 | bb5:12 | ab5:8 c6:4 | b5:12', 12); PH = (a, b, c, d)
    # who stands where, and how high
    W = [(s.part('clarinet', CLARINET, 0, 12, 84, hall=0.12), 0), (s.part('violins 1', VN1, 0, 30, 84, hall=0.12), 0), (s.part('flute', FLUTE, 0, 46, 88, hall=0.12), 12), (s.part('cellos', CELLO, 0, 60, 80, hall=0.12), -12), (s.part('trumpet', TRUMPET, 0, 74, 80, hall=0.1), -12), (s.part('violins 2', VN2, 0, 88, 84, hall=0.12), 0), (s.part('horns', HORN, 0, 102, 92, hall=0.15), -12), (s.part('trombones', TROMBONE, 0, 116, 78, hall=0.1), -12)]
    for p, x in zip((q for q, _ in W), (-3.5, -3.5, -5.5, -4.5, -5, -5, -5, -7)): p.db = x
    org, ped, hp = s.part('organ', PIPES, -10, 64, 100, hall=0.2), s.part('organ pedal', PIPES, -10, 64, 100, hall=0.2), s.part('harp', HARP, -9.5, 40, 96, hall=0.15); cb, vcp, tu = s.part('basses', CBS, -5.5, 66, 64), s.part('pizzicato low', CBP, -4, 64, 60), s.part('tuba', TUBA, -10, 70, 66)
    pah, ph2 = s.part('violas', VLA_, -9, 78, 76), s.part('pizzicato', VN2P, -8.5, 50, 76); cho = s.part('choir', CHOIR, -8.5, 64, 110, hall=0.3); tim, kit, orc, bd = s.part('timpani', TIMP, -7.5, 62, 80), s.part('drums', 0, -11, 64, 56, kit=True), s.part('plates', ORCH, -12, 70, 86, kit=True), s.part('big drum', ORCH, -9, 60, 70, kit=True); cym, xy, gk = s.part('cymbal', CYMS, -14, 76, 84, kit=True), s.part('xylophone', XYLO, -12, 84, 64), s.part('glockenspiel', GLOCK, -14, 96, 96)

    t_of = lambda i: F + i * 96 if i < 4 else G + (i - 4) * 96
    for v, (p, up) in enumerate(W):
        for stage in range(v, 8):
            q = PH[(stage - v) % 4]; at = t_of(stage); k = 2 if stage >= 4 else 0; first = (stage - v) % 4 == 0; vel = (104 if stage == v else 88 if first else 66) + (0 if stage < 6 else 4 if stage == v else 8); oct_ = up + (12 if p.name == 'violins 1' and stage == 6 else 0) - (12 if p.name == 'flute' and q is not a else 0)
            if (stage - v) % 4 == 2 and p.name in ('trumpet', 'trombones', 'horns'): q = [(t, 4, n) for t, l, n in q if t % 4 == 0]                 # brass does not run, it walks
            sing(p, q, at, oct_ + k, vel, 0.97 if first or (stage - v) % 4 == 3 else 0.9, arc=7, swell=0.4 if (stage - v) % 4 in (0, 3) else 0)
    sing(xy, c, t_of(6), 2, 70, 0.8, swell=0); sing(xy, c, t_of(7), 2, 78, 0.8, swell=0); sing(gk, a, t_of(7), 14, 70, 1.4, swell=0); sing(cho, by(d, -12), t_of(5), 2, 78, 1.0, swell=0.4); sing(cho, by(d, -12), t_of(6), 2, 84, 1.0, swell=0.4); sing(cho, by(d, -12), t_of(7), 2, 92, 1.0, swell=0.4); sing(cho, by(a, -12), t_of(7), 2, 88, 1.0, swell=0.4)

    # the bass goes down the stairs, the others say pah-pah
    for i, (st, ln, c_) in enumerate(h):
        lo = 28 + (c_[2] - 28) % 12; bar = st // M; up = bar >= 44; mid = 40 <= bar < 44; intro = bar < 8
        if not mid and not intro:
            vcp.note(st, 3, lo + (12 if lo < 36 else 0), 90, 0.9); cb.note(st, 10 if up else 4, lo, 84 if up else 74, 0.9)
            for t in (4, 8): ts = tones(c_, 60, 73)[:3]; [ph2.note(st + t, 2, n, 76 if t == 4 else 66, 0.8) for n in ts]; [pah.note(st + t, 3, n, 80 if t == 4 else 68, 0.8) for n in ts[:2]] if bar >= 16 else None
            if up: tu.note(st, 7, lo if lo > 30 else lo + 12, 84); tim.note(st, 4, 38 + (c_[2] - 38) % 12, 92); [tim.note(st + t, 2, 38 + (c_[2] - 38) % 12, 60) for t in (8, 10)] if bar % 2 else None; [org.note(st, 12, n, 74, 1.0) for n in tones(c_, 60, 77)[:4]]; ped.note(st, 12, lo + (12 if lo < 36 else 0), 80, 1.0)
            elif bar >= 24: tim.note(st, 4, 38 + (c_[2] - 38) % 12, 70)
        ringing(hp, [(st, ln, c_)], 55, 86, (0, 1, 2, 3, 4, 5) if i % 2 == 0 else (5, 4, 3, 2, 1, 0), 2, 62, 0, 1.4) if (bar < 24 or 28 <= bar < 40) and not mid else None
    # the curtain: organ, a chord at a time, and the harp
    for i, (st, ln, c_) in enumerate(h[:8]): [org.note(st, 12, n, 78, 1.0) for n in tones(c_, 55, 76)[:5]]; ped.note(st, 12, 36 + (c_[2] - 36) % 12, 84, 1.0); cb.note(st, 12, 28 + (c_[2] - 28) % 12, 70, 1.0)
    sing(W[6][0], cut(a, 0, 8 * M), I, -12, 66, 1.0, swell=0.6); roll(tim, 6 * M, 24, 43, 36, 90); gliss(hp, 7 * M, 12, 55, 91, scale('c', 'harm'), 80); swell_cym(cym, 6 * M, 8 * M, 20, 100)
    # the lights go out. One of them comes back on, and it is on you
    for st, ln, c_ in h[40:44]: ped.note(st, 12, 36 + (c_[2] - 36) % 12, 70, 1.0); [cho.note(st, 12, n, 60, 1.0) for n in tones(c_, 60, 74)[:3]]; bd.note(st, 6, 36, 70, 1.0, False); bd.note(st + 3, 6, 36, 52, 1.0, False)
    [ce_.note(N + t, l, n, 72, 1.0) for ce_ in (W[0][0],) for t, l, n in line('g5:8 c5:4 | eb5:12 | a5:8 d5:4 | c#5:8 r:4', 12)]; swell_cym(cym, N + 24, G, 20, 112); roll(tim, N + 24, 24, 45, 40, 112); gliss(hp, G - 8, 8, 57, 93, scale('d', 'harm'), 90); roll(kit, G - 12, 12, SNARE, 40, 104)
    # bow, and up with the curtain again
    for t, sy, v in ((0, 'Dm', 104), (12, 'Dm7b5', 100), (24, 'G7', 104), (36, 'G7', 108)):
        c_ = ch(sy); lo = 28 + (c_[2] - 28) % 12; ln = 10 if t < 24 else 8; [p.note(E + t, ln, n, v - 8, 0.95) for p, lo_, hi_, k in ((W[4][0], 62, 77, 2), (W[6][0], 55, 69, 2), (W[7][0], 48, 62, 2), (W[1][0], 74, 88, 2), (W[5][0], 65, 79, 2), (org, 55, 79, 5), (cho, 62, 76, 2)) for n in tones(c_, lo_, hi_)[-k:]]; [p.note(E + t, ln, n, v, 0.95) for p, n in ((cb, lo), (tu, lo if lo > 30 else lo + 12), (ped, lo + 12), (W[3][0], lo + 12))]; tim.note(E + t, 4, 38 + (c_[2] - 38) % 12, v); orc.note(E + t, 8, 57, v - 6); bd.note(E + t, 6, 36, v - 4)
    gliss(hp, E + 14, 10, 53, 89, scale('c', 'harm'), 84); gliss(hp, E + 38, 10, 53, 89, scale('c', 'harm'), 88); roll(tim, E + 40, 8, 43, 60, 100)

    for x in [t_of(i) for i in range(8)]: (orc.note(x, 8, 57, 72 + 5 * (x // 96), 1.0), bd.note(x, 6, 36, 80 + 3 * (x // 96))) if x >= t_of(2) else cym.note(x, 6, 70, 60, 1.0)
    drum(kit, F + 96, 8, (HAT, '..x.x.', 40), bar=12); drum(kit, F + 192, 16, (KICK, 'X.....', 84), (SNARE, '..o.o.', 60), bar=12); drum(kit, G, 32, (KICK, 'X.....', 100), (SNARE, '..x.x.', 78), (HAT, '..x.x.', 44), bar=12); drum(kit, G + 192, 16, (SNARE, 'o..oox', 62), (RIDE, 'x.x.x.', 54), bar=12)
    for i in (1, 2, 3, 5, 6, 7): gliss(hp, t_of(i) - 6, 6, 60, 89, scale('c' if i < 4 else 'd', 'harm'), 72 + 3 * i)
    s.shape = [(0, 2), (7, 2.5), (8, 2.5), (16, 2.5), (24, 1.5), (32, 0.8), (40, 0.5), (41, 3), (43.8, 1), (44, 0), (79.5, 0), (80, 2)]
    return s


# ================================================================================================ San Francisco, 2023
@song
def frisco():
    # fog. Two horns far out on the water that do not know of each other (every six bars, every eight), a bell on a buoy, a clarinet walking uphill, and a celesta that tries to remember a lullaby. It has four of the five notes.
    # Each time the last one is due the harmony goes somewhere else
    s = Piece('frisco', 60, 24, '霧のなかの声', seed=29, room=(4.4, 1.0)); M = 16
    h = s.harm = prog('Fmaj7#11 | Fmaj7#11 | Am9 | Am9 | Dm9 | Dm9 | Em7 | Em7 | Fmaj7 | Fmaj7 | Cmaj7/E | Cmaj7/E | Abmaj7#11 | Abmaj7#11 | G9sus4 | G9sus4 | Dbmaj7#11 | Dbmaj7#11 | Am9 | Am9 | Dm9 | Dm9 | G9sus4 | G9sus4')
    cl, ce, mb = s.part('clarinet', CLARINET, -1.5, 46, 104, hall=0.45), s.part('celesta', CELESTA, -4, 84, 104, hall=0.8), s.part('music box', MUSICBOX, -13, 92, 110, hall=0.9); tb, tu, bn, hn = s.part('trombones', TROMBONE, -6, 96, 100, hall=0.6, lp=1500), s.part('tuba', TUBA, -7, 90, 90, hall=0.4), s.part('bassoon', BASSOON, -12, 88, 90, hall=0.4, lp=1500), s.part('far horn', HORN, -9.5, 14, 120, hall=1.0, lp=1100)
    st = [s.part(n, p, d, pan, 110, hall=0.45) for n, p, d, pan in (('cellos', VCSS, -10.5, 82), ('violas', VLAS, -11, 72), ('violins 2', VN2S, -11.5, 50), ('violins 1', VN1S, -12.5, 40))]; ooh, cb = s.part('voices', OOHS, -13, 64, 120, hall=0.7, lp=3000), s.part('basses', CBSS, -8, 66, 90, hall=0.2); hp = s.part('harp', HARP, -8.5, 34, 100, hall=0.5); bell, sea = s.part('buoy', TUBULAR, -16, 116, 120, hall=1.0, cents=18, lp=3500), s.part('water', CYMS, -23, 64, 110, kit=True, hall=0.3, lp=3800)

    song_ = line('r:16 | r:16 | r:8 e4:4 a4:4 | b4:10 a4:2 e4:4 | f4:12 e4:2 d4:2 | a4:13 r:3 | r:4 b3:4 e4:4 g4:4 | a4:6 g4:2 d4:8 | c5:11 b4:2 a4:3 | e4:13 r:3 | r:16 | r:16 | r:4 eb4:4 g4:4 d5:4 | c5:12 g4:4 | a4:11 f4:5 | d4:12 r:4 | r:8 ab4:4 c5:4 | g4:14 r:2 | r:8 e4:4 a4:4 | b4:8 c5:4 e5:4 | d5:10 c5:2 a4:4 | f4:12 e4:4 | d4:16 | r:16'); sing(cl, song_, 0, 0, 78, 1.0, arc=12, swell=1.2)
    # what it remembers: (when, the notes, how far apart, how loud)
    for t, q, d, v in ((1 * M + 8, 'g5 e5', 4, 66), (6 * M + 12, 'g5 e5 f5', 4, 68), (10 * M, 'g5 e5 f5 d5', 4, 80), (11 * M + 4, 'g5 e5 f5 d5', 4.0, 74), (15 * M + 4, 'g5 e5 f5 d5', 3.0, 76), (17 * M + 6, 'ab5 f5 gb5 eb5', 3, 60), (22 * M, 'g5 e5 f5 d5', 5, 70), (23 * M + 10, 'g5', 4, 54)):
        for i, n in enumerate(q.split()): ce.note(t + i * d, d, pit(n), v - i * 2, 2.2); mb.note(t + i * d + 0.1, d, pit(n) + 12, v - 14, 1.8)
    # the horns on the water
    for b in (0, 6, 12, 18):
        c = chord_at(h, b * M); r = 29 + (c[2] - 29) % 12; [p.note(b * M, 22, r + k, 74, 1.0, False) for p, k in ((tu, 0), (tb, 12), (tb, 19), (bn, 12))]
        for p in (tu, tb, bn): p.hair(b * M, b * M + 7, -22, 0); p.hair(b * M + 7, b * M + 14, 0, -2); p.hair(b * M + 14, b * M + 22, -2, -26)
    for b in (3, 11, 19): t = b * M; c = chord_at(h, t); r = 48 + (c[0] + 7 - 48) % 12; hn.note(t, 10, r + 3 if (r + 3 - c[0]) % 12 in c[1] else r, 70, 1.0, False); hn.note(t + 10, 12, r - 5 if (r - 5 - c[0]) % 12 in c[1] else r, 66, 1.0, False); hn.hair(t, t + 5, -18, 0); hn.hair(t + 5, t + 12, 0, -3); hn.hair(t + 12, t + 22, -3, -24)
    v = lead_voices(h, [(48, 60), (55, 67), (60, 72), (67, 79)], mind=[song_]); [hold(p, q, 0, 60, 1.05) for p, q in zip(st, v)]; [hold(ooh, q, 0, 56, 1.03) for q in v[1:3]]
    for p, a in zip(st, (0, 3, 5, 2)): [p.expr(t, 112 * 10 ** ((-3.5 + 3.5 * math.cos(2 * math.pi * (6 * t / 384 - a / 6))) / 40)) for t in np.arange(0, 384, 1.0)]
    [ooh.expr(t, 112 * 10 ** ((-7 + 7 * math.sin(2 * math.pi * 3 * t / 384 - 1.2)) / 40)) for t in np.arange(0, 384, 1.0)]
    for st_, ln, c in h[::2]: r = 28 + (c[2] - 28) % 12; r += 12 if r < 31 else 0; cb.note(st_, 32, r, 62, 1.0); cb.hair(st_, st_ + 10, -6, 0); cb.hair(st_ + 10, st_ + 31, 0, -8); q = tones(c, 60, 79); [hp.note(st_ + 16 + i * 2, 6, n, 62 - i * 3, 1.6) for i, n in enumerate((r + 12, r + 19 if (c[2] + 7 - c[0]) % 12 in c[1] else q[0], q[1], q[3]))]; hp.note(st_, 10, r + 12, 58, 1.6)
    for t, n in ((2 * M + 5, 71), (5 * M + 12, 71), (9 * M + 2, 71), (13 * M + 9, 74), (16 * M + 13, 72), (20 * M + 6, 71)): bell.note(t, 10, n, 62, 1.0)
    for b in (2, 8, 14, 20): swell_cym(sea, b * M, (b + 2) * M, 20, 80)
    return s


@song
def voice():
    # the whole lullaby at last, as sweet as it can be made: somebody speaks who is not there. Only at the very end the second music box is a hair too low, one viola makes the last chord small for a moment, and the last note comes a little too soon
    s = Piece('voice', 72, 32, 'おやすみ、ミオ', seed=30, bar16=12, room=(3.2, 1.0)); M = 12; B2 = 16 * M
    L = line('g5:8 e5:4 | f5:8 d5:4 | c5:8 g4:4 | c5:12 | g5:8 e5:4 | a5:8 f5:4 | e5:4 d5:4 b4:4 | c5:12 | e5:4 f5:4 g5:4 | a5:8 f5:4 | d5:4 e5:4 f5:4 | g5:12 | g5:8 e5:4 | f5:8 d5:4 | c5:4 e5:4 d5:4 | c5:12', 12)
    a = 'C | G/B | Am7 | C/G | C/E | F | C/G G7 | C | C7/E | Fmaj7 | Dm7 | G7 | C | G/B | F6 G7 | C'; a2 = 'C | G/B | Am7 | C/G | C/E | Fmaj7 | C/G G7 | Am7 | C7/E | F | Fm6 | G7sus4 | C | G/B | F6 G7 | C'; h = s.harm = prog(a + ' | ' + a2, 12)
    mb, m2, ce = s.part('music box', MUSICBOX, -1.5, 56, 96, hall=0.4), s.part('second music box', MUSICBOX, -8, 80, 100, hall=0.5, cents=-26), s.part('celesta', CELESTA, -13, 42, 100, hall=0.5); aah, ooh = s.part('choir', CHOIR, -4, 64, 116, hall=0.45), s.part('voices below', OOHS, -12, 64, 116, hall=0.45); hp = s.part('harp', HARP, -7.5, 32, 96, hall=0.3)
    v1, v2, va, vc, cb = s.part('violins 1', VN1S, -6, 42, 100, hall=0.25), s.part('violins 2', VN2S, -10.5, 52, 100, hall=0.2), s.part('violas', VLAS, -10.5, 74, 100, hall=0.2), s.part('cellos', VCSS, -7.5, 84, 96, hall=0.2), s.part('basses', CBSS, -6.5, 66, 84, hall=0.1); hn = s.part('horn', HORN, -12, 94, 110, hall=0.5, lp=3000); sv = s.part('solo violin', VIOLIN, -9, 48, 104, hall=0.45)
    # first by the box alone, wound up by hand; the strings only breathe
    sing(mb, L, 0, 0, 74, 2.0, arc=5, swell=0, gap=99); sing(mb, L, 0, 12, 56, 1.6, arc=5, swell=0, gap=99); sing(mb, L[:-1], B2, 0, 68, 2.0, arc=5, swell=0, gap=99)
    # then somebody sings it
    sing(aah, L[:-1], B2, 0, 80, 1.03, arc=10, swell=0.6, gap=99); aah.note(B2 + 15 * M, 10, 72, 74, 1.0); aah.hair(B2 + 15 * M, B2 + 15 * M + 10, -1, -14); sing(ooh, under_line(L[:-1], prog(a2, 12)), B2, 0, 70, 1.03, swell=0.5, gap=99)
    sing(v1, line('r:12 | r:12 | e5:12 | e5:8 g5:4 | g5:12 | c6:12 | c6:8 b5:4 | g5:12 | bb5:12 | c6:8 a5:4 | a5:12 | b5:8 d6:4 | e6:12 | d6:12 | c6:4 a5:4 b5:4 | g5:12', 12), 0, 0, 70, 1.03, swell=0.8)
    sing(v1, line('e6:12 | d6:12 | c6:8 b5:4 | g5:12 | c6:12 | c6:8 a5:4 | g5:8 f5:4 | e5:12 | bb5:12 | a5:8 c6:4 | ab5:8 d6:4 | c6:8 b5:4 | e6:12 | d6:12 | c6:4 a5:4 b5:4 | g5:12', 12), B2, 0, 76, 1.03, swell=0.8)
    sing(sv, line('r:12 | r:12 | r:4 e6:4 d6:4 | c6:8 g5:4 | r:12 | r:4 c6:4 e6:4 | d6:12 | c6:8 r:4 | r:12 | r:4 f6:4 e6:4 | d6:8 c6:4 | d6:12 | r:12 | r:12 | r:12 | r:12', 12), B2, 0, 72, 1.0, swell=1.0)
    sing(vc, line('c4:12 | b3:12 | a3:8 b3:4 | c4:8 e4:4 | e4:12 | f4:8 a3:4 | g3:8 f3:4 | e3:12 | bb3:12 | a3:8 c4:4 | f3:8 a3:4 | b3:8 g3:4 | c4:12 | b3:12 | a3:4 c4:4 b3:4 | c4:12', 12), B2, 0, 74, 1.03, swell=0.8); hold(vc, lead_voices(prog(a, 12), [(48, 60)])[0], 0, 62)
    v = lead_voices(h, [(55, 67), (60, 72)], mind=[L, later(L, B2)]); [hold(p, q, 0, 62, 1.04) for p, q in zip((va, v2), v)]; [p.ride((0, -9), (4, -5), (8, -3), (15, -1), (16, 0), (28, 0), (31, -3), (32, -9)) for p in (va, v2)]; cb.ride((0, -9), (8, -3), (16, 0), (30, -1), (32, -9))
    for st, ln, c in h: r = 28 + (c[2] - 28) % 12; r += 12 if r < 36 else 0; (cb.note(st, ln, r, 62, 0.98) if st >= 4 * M else None); ringing(hp, [(st, ln, c)], r + 12, 79, (0, 2, 3, 4, 5, 4) if ln == 12 else (0, 2, 3), 2, 66 if st < B2 else 70, 0, 2.0)
    for b, q in ((3, 'e6 g6'), (7, 'g6 e6'), (11, 'd6 b5'), (B2 // M + 3, 'g6 c7'), (B2 // M + 7, 'e6 a6'), (B2 // M + 11, 'f6 d6')): [ce.note(b * M + 4 + i * 4, 4, pit(n), 62, 1.8) for i, n in enumerate(q.split())]
    sing(hn, line('g4:12 | f4:8 g4:4 | e4:12 | g4:12 | g4:12 | a4:8 c5:4 | bb4:8 a4:4 | c5:12', 12), B2, 0, 66, 1.0, swell=0.8) if 0 else sing(hn, line('r:12 | r:12 | r:12 | r:12 | r:12 | r:12 | r:12 | a4:8 g4:4 | g4:12 | f4:8 a4:4 | ab4:12 | c5:8 b4:4 | r:12 | r:12 | r:12 | r:12', 12), B2, 0, 66, 1.0, swell=0.8)
    # the seam
    for t, l, p in L[-4:-1]: m2.note(B2 + t, l, p, 74, 1.8, False); m2.note(B2 + t, l, p + 12, 52, 1.5, False)
    mb.note(B2 + 15 * M - 0.9, 12, 72, 66, 1.6, False); m2.note(B2 + 15 * M - 0.9, 12, 72, 74, 1.6, False); ex = s.part('one viola', VIOLA, -17, 78, 100, hall=0.4); ex.note(B2 + 15 * M + 5, 7, 63, 56, 1.0, False); ex.hair(B2 + 15 * M + 5, B2 + 15 * M + 9, -14, 0); ex.hair(B2 + 15 * M + 9, B2 + 16 * M, 0, -14)
    s.shape = [(0, 1), (8, 0.5), (16, 0), (31, 0), (32, 1)]
    return s


@song
def boss6():
    # the one who always comes back. The lullaby has become a hammer (its five notes in minor). Every eight bars somebody hits it so hard that everything stops - and it stands up and begins again from the first note, and everybody around it plays faster:
    # quarters, eighths, a gallop, sixteenths. Only the fourth time it remembers for eight bars what it was made of. Under the silences a little heart goes on
    s = Piece('boss6', 152, 56, 'なんども起きあがる', seed=31); M = 16; S = [i * 8 * M for i in range(7)]
    ha = 'Cm | Cm | Fm/Ab | G7 | Ab Eb/Bb | Fm Cm/G | G7/B G7 | Cm'; mj = 'Eb | Bb/D | Cm7 | Gm/Bb | Ab | Eb/G Fm7 | Bb7sus4 | G7'; h = s.harm = prog(' | '.join([ha, ha, ha, mj, ha])) + moved(prog(ha), S[5], 1) + moved(prog(ha), S[6], 2)
    T = line('g4:4 eb4:4 f4:4 d4:4 | c4:6 c4:2 d4:4 eb4:4 | ab4:4 f4:4 g4:4 eb4:4 | d4:6 d4:2 eb4:4 f4:4 | c5:4 ab4:4 bb4:4 g4:4 | f4:4 ab4:4 g4:4 eb4:4 | d4:4 f4:4 b3:4 d4:4 | c4:3 r:13')
    t1, hn, tb, tu = s.part('trumpets', TRUMPET, -3.5, 78, 78, hall=0.1), s.part('horns', HORN, -4, 94, 90, hall=0.15), s.part('trombones', TROMBONE, -5.5, 104, 78, hall=0.1), s.part('tuba', TUBA, -8.5, 62, 66); cho, chl = s.part('choir', CHOIR, -5, 60, 116, hall=0.35), s.part('choir below', CHOIR, -7.5, 72, 116, hall=0.35)
    v1, v2, va, vc, cb = s.part('violins 1', VN1, -4.5, 40, 80, hall=0.12), s.part('violins 2', VN2, -8, 50, 76), s.part('violas', VLA_, -8, 74, 74), s.part('cellos', CELLO, -6.5, 80, 60), s.part('basses', CBS, -5.5, 64, 56); bn, pc, xy = s.part('bassoon', BASSOON, -9, 72, 66), s.part('piccolo', PICCOLO, -11, 50, 84), s.part('xylophone', XYLO, -10, 34, 64)
    tim, kit, orc, bd = s.part('timpani', TIMP, -5, 62, 72), s.part('drums', 0, -7.5, 64, 44, kit=True), s.part('plates', ORCH, -12, 70, 84, kit=True), s.part('big drum', ORCH, -8, 60, 66, kit=True); mb, ce, hp = s.part('music box', MUSICBOX, -7, 58, 104, hall=0.6), s.part('celesta', CELESTA, -12, 84, 104, hall=0.6), s.part('harp', HARP, -9, 36, 90, hall=0.2); st, svc = s.part('slow violins', VN1S, -5, 42, 96, hall=0.2), s.part('slow cellos', VCSS, -7, 84, 96, hall=0.2); hrt = s.part('heart', BIGDRUM, -10, 64, 80, hall=0.2); rl = s.part('cymbal', CYMS, -13, 78, 80, kit=True); sn = s.part('march snare', MARCH, -13, 58, 60, kit=True)
    seven = lambda q: [n for n in q if n[0] < 7 * M]; ham = lambda p, q, at, u, v, l=0.72: [p.note(at + t, ln, n + u, v + (9 if t % 16 == 0 else 4 if t % 8 == 0 else 0), l if ln <= 4 else 0.86) for t, ln, n in q]
    bass = lambda c, lo=28: lo + (c[2] - lo) % 12

    def stop(k, u):                                                         # it is down
        t0 = S[k] + 7 * M; c = chord_at(h, t0); ts = tones(c, 60, 81)
        for p, q in ((t1, ts[-3:-1]), (hn, ts[:2]), (cho, ts[1:4]), (v1, [ts[-1] + 12 if ts[-1] < 80 else ts[-1]]), (v2, ts[2:4]), (va, ts[:2])): [p.note(t0, 2.4, n, 98, 0.95) for n in q]
        for p, n in ((tb, 48 + (c[0] - 48) % 12), (tb, 55 + (c[0] - 48) % 12), (chl, 48 + (c[0] - 48) % 12), (vc, bass(c) + 12), (cb, bass(c)), (tu, bass(c) + (12 if bass(c) < 31 else 0))): p.note(t0, 2.4, n, 98, 0.95)
        tim.note(t0, 3, 38 + (c[2] - 38) % 12, 98); kit.note(t0 + 0.06, 2, KICK, 100); kit.note(t0, 2, SNARE, 92); orc.note(t0, 6, 57, 94); bd.note(t0 + 0.12, 6, 36, 94)
    for k in range(7):
        if k != 3: stop(k, 0)
    for t0, v in ((S[0], 80), (S[1], 74), (S[2], 70), (S[4], 70), (S[5], 78), (S[6], 84)): [(hrt.note(t0 + 7 * M + t, 3, 36, v - (12 if i % 2 else 0), 1.0, False)) for i, t in enumerate((6, 7.6, 11, 12.6))]
    # what one hears in the holes: the first notes of the lullaby, one more each time
    for k, n in ((0, 1), (1, 2), (2, 3), (4, 3), (5, 2), (6, 1)): u = (0, 0, 0, 0, 0, 1, 2)[k]; [(mb.note(S[k] + 7 * M + 5 + i * 3, 3, p + u, 78, 1.8), ce.note(S[k] + 7 * M + 5 + i * 3, 3, p + u + 12, 56, 1.8)) for i, p in enumerate((79, 75, 77)[:n])]

    # 1. it gets up: quarters, low
    q = seven(T); ham(tb, q, S[0], 0, 90); ham(bn, q, S[0], 0, 84); ham(vc, q, S[0], 0, 88)
    for b in range(7):
        for i in range(4): c = chord_at(h, S[0] + b * M + i * 4); r = bass(c); [p.note(S[0] + b * M + i * 4, 3, n, 96 if i % 2 == 0 else 82, 0.7) for p, n in ((cb, r), (tu, r + (12 if r < 31 else 0)))]; tim.note(S[0] + b * M + i * 4, 3, 38 + (c[2] - 38) % 12, 100 if i == 0 else 78)
    [cho.note(S[0] + b * M, 14, n, 70 + b * 3, 0.98) for b in range(4, 7) for n in tones(chord_at(h, S[0] + b * M), 60, 74)[:3]]
    # 2. eighths
    ham(hn, q, S[1], 0, 94); ham(tb, q, S[1], -12, 84); ham(t1, cut(q, 4 * M, 7 * M), S[1] + 4 * M, 12, 84); ham(vc, q, S[1], 0, 84)
    # 3. a gallop
    ham(t1, q, S[2], 12, 94); ham(hn, q, S[2], 0, 88); ham(tb, under_line(q, prog(ha)), S[2], 0, 80)
    # 5. sixteenths
    ham(t1, q, S[4], 12, 96); ham(hn, under_line(by(q, 12), prog(ha)), S[4], 0, 90); ham(tb, q, S[4], 0, 88); ham(xy, [(t + i * 1, 1, n) for t, l, n in q for i in range(int(l))], S[4], 12, 74)
    # 6. a half step higher, and behind every note its own echo
    ham(t1, q, S[5], 13, 98); ham(tb, [(t + 2, l, n) for t, l, n in q if t + 2 < 7 * M], S[5], 1, 90); ham(hn, by(q, 0), S[5], 1, 90); ham(xy, [(t + i * 1, 1, n) for t, l, n in q for i in range(int(l))], S[5], 13, 78)
    # 7. and once more, everybody, the choir with the song in long notes across it
    ham(t1, q, S[6], 14, 102); ham(hn, by(q, 0), S[6], 2, 96); ham(tb, q, S[6], 2, 96); ham(xy, [(t + i * 1, 1, n) for t, l, n in q for i in range(int(l))], S[6], 14, 82); ham(pc, [(t + i * 2, 2, n) for t, l, n in q for i in range(int(l // 2))], S[6], 26, 80)

    for k, u, big in ((1, 0, 'eb5:16 | g5:16 | ab5:16 | g5:8 f5:8 | eb5:8 g5:8 | f5:8 eb5:8 | d5:8 b4:8'), (2, 0, 'g5:16 | eb5:16 | f5:16 | d5:16 | ab5:8 g5:8 | ab5:8 g5:8 | f5:8 d5:8'), (4, 0, 'c6:16 | g5:16 | ab5:16 | b5:16 | c6:8 bb5:8 | ab5:8 g5:8 | f5:8 g5:8'), (5, 1, 'g5:16 | c6:8 b5:8 | c6:8 ab5:8 | g5:16 | ab5:8 bb5:8 | c6:8 g5:8 | b5:8 d6:8'), (6, 2, 'c6:8 g5:8 | eb5:8 g5:8 | f5:8 c6:8 | d6:16 | eb6:8 d6:8 | c6:8 g5:8 | f5:8 b5:8')):
        bl = line(big); sing(cho, by(bl, -12 if min(p for _, _, p in bl) > 74 else 0) if k < 2 else by(bl, 0) if max(p for _, _, p in bl) + u < 82 else by(bl, -12), S[k], u, 84 + k * 2, 1.0, swell=0.5, gap=99); sing(chl, under_line(by(bl, -12), moved(prog(ha), 0, 0)), S[k], u, 80 + k * 2, 1.0, swell=0.5, gap=99); sing(v1, by(bl, 12 if max(p for _, _, p in bl) < 80 else 0), S[k], u, 88 + k, 1.0, swell=0.4, gap=99) if k in (2, 5, 6) else None

    # the engine: (which round, what one bar of it sounds like)
    rhythm = {1: ('X.x.x.x.X.x.x.x.', 2), 2: ('X.xxX.xxX.xxX.xx', 1), 4: ('XxxxXxxxXxxxXxxx', 1), 5: ('XxxxXxxxXxxxXxxx', 1), 6: ('XxxxXxxxXxxxXxxx', 1)}
    for k, (pat, l) in rhythm.items():
        for b in range(7):
            for i, x in enumerate(pat):
                if x == '.': continue
                t = S[k] + b * M + i; c = chord_at(h, t); r = bass(c); v = 98 if x == 'X' else 80; o = 12 if i % 4 == 2 and k > 1 else 0
                vc.note(t, l, r + 12 + o, v, 0.75) if k != 1 else None; (cb.note(t, 2 if i % 2 == 0 else 1, r, v, 0.75) if i % 2 == 0 else None); up = tones(c, 57, 74); va.note(t, l, up[(i // 2) % 2], v - 6, 0.75); v2.note(t, l, up[2 + (i // 2) % 2] if len(up) > 3 else up[-1], v - 6, 0.75)
                (v1.note(t, l, tones(c, 74, 88)[(0, 1, 2, 1)[i % 4]], v - 4, 0.8) if k == 4 else None)
            for i in (0, 8): c = chord_at(h, S[k] + b * M + i); r = bass(c); tu.note(S[k] + b * M + i, 6, r + (12 if r < 31 else 0), 88)
            for i, v in {1: ((0, 100), (4, 74), (8, 90), (12, 74)), 2: ((0, 104), (6, 70), (8, 92), (14, 74)), 4: ((0, 106), (3, 70), (6, 78), (8, 96), (12, 84), (14, 74)), 5: ((0, 106), (2, 66), (4, 84), (8, 98), (10, 66), (12, 86)), 6: ((0, 98), (2, 66), (4, 82), (6, 70), (8, 94), (10, 70), (12, 86), (14, 76))}[k]: c = chord_at(h, S[k] + b * M + i); tim.note(S[k] + b * M + i, 2, 38 + (c[2] - 38) % 12, v)
    drum(kit, S[0], 7, (KICK, 'X...x...x...x...', 90)); drum(bd, S[0], 7, (36, 'X...............', 90)); drum(kit, S[1], 7, (KICK, 'X...x...X...x...', 98), (SNARE, '....X.......X...', 86), (HAT, 'x.x.x.x.x.x.x.x.', 48)); drum(kit, S[2], 7, (KICK, 'X.....x.X.....x.', 102), (SNARE, '..xxX.xx..xxX.xx', 82), (HAT, 'x.x.x.x.x.x.x.x.', 50)); drum(kit, S[4], 7, (KICK, 'X..x..x.X..x..x.', 104), (SNARE, '....X..o.o..X.oo', 100), (RIDE, 'X.x.X.x.X.x.X.x.', 58))
    drum(kit, S[5], 7, (KICK, 'X.x...x.X.x...x.', 106), (SNARE, 'o.ooX.ooo.ooX.oo', 98), (RIDE, 'X.x.X.x.X.x.X.x.', 58)); drum(kit, S[6], 7, (KICK, 'X.x.X.x.X.x.X.x.', 108), (SNARE, 'oooxXoooooox Xooo'.replace(' ', ''), 102), (RIDE, 'X.X.X.X.X.X.X.X.', 60)); [orc.note(x, 8, 57, 88 + 2 * i, 1.0) for i, x in enumerate((S[1], S[2], S[4], S[5], S[6], S[6] + 4 * M))]

    # 4. what it is made of
    lul = line('g5:8 eb5:8 | f5:8 d5:8 | eb5:8 c5:8 | d5:12 bb4:4 | c5:8 eb5:8 | g5:8 ab5:8 | f5:16 | g5:4 r:12'); lul = line('bb5:8 g5:8 | ab5:8 f5:8 | eb5:12 g5:4 | f5:8 d5:8 | eb5:8 c5:8 | bb4:8 ab5:8 | f5:16 | g5:4 r:12')
    sing(mb, lul, S[3], 0, 80, 1.6, swell=0); sing(st, lul, S[3], 0, 78, 1.02, swell=0.8, gap=99); sing(cho, by(lul, -12), S[3], 0, 66, 1.02, swell=0.6, gap=99); sing(svc, line('eb3:16 | d3:16 | c3:16 | bb2:16 | ab2:16 | g2:8 f2:8 | bb2:16 | b2:4 r:12'), S[3], 0, 78, 1.02); ringing(hp, prog(mj)[:-1], 51, 82, (0, 2, 3, 4, 5, 4, 3, 2), 2, 70, S[3], 1.8)
    hold(va, [q for q in lead_voices(prog(mj), [(58, 70)], mind=[lul])[0] if q[0] < 7 * M], S[3], 56)
    for i in range(7 * 8): tim.note(S[3] + i * 2, 1.6, 38 + (chord_at(h, S[3] + i * 2)[2] - 38) % 12, 42 + (i > 40) * (i - 40) * 3 + (8 if i % 8 == 0 else 0))
    swell_cym(rl, S[3] + 5 * M, S[3] + 7 * M, 20, 108); roll(kit, S[3] + 6 * M, 16, SNARE, 24, 96); stop(3, 0); s.shape = [(0, 1), (8, 1), (16, 0), (24, 0), (24.2, 1), (31, 1), (32, -0.5), (56, -0.5)]; s.shape[-1] = (56, 1)
    return s


# ================================================================================================ the end of the road
@song
def zero():
    # nobody is awake. One piano, one finger, a very large room. The song of the beginning, a little of it at a time; between the pieces it waits whether somebody goes on. The last note comes when one has stopped waiting for it, and much too deep
    s = Piece('zero', 58, 28, 'だれも起きていない', seed=32, bar16=12, room=(5.6, 1.0)); M = 12; pn = s.part('piano', PIANO, 0, 60, 90, hall=0.62, loose=2.2); far = s.part('strings of the piano', WARM, -23, 64, 120, hall=1.0, lp=1800); s.harm = prog('Dm | Dm | Dm | Gm | A7 | A7 | Dm | Dm | Gm | Dm | Dm | Dm | F | F | F | Bb | C7 | C7 | C7 | Dm | Gm | A7 | A7 | A7 | A7 | Dm | Dm | Dm', 12)
    for b, x, v in ((0, 'a4:4 d5:4 e5:4 | f5:8 e5:4', 70), (3, 'd5:4 g5:4 f5:4 | e5:8 c#5:4', 66), (6, 'a4:4 d5:4 e5:4 | f5:8 a5:4 | g5:4 f5:4 e5:4 | d5:12', 72), (12, 'c6:4 f6:4 g6:4 | a6:8 g6:4', 58), (15, 'f5:4 a#5:4 a5:4 | g5:8 e5:4', 64), (19, 'a4:4 d5:4 e5:4 | f5:8 a#5:4 | a5:12', 70), (23, 'g5:4 r:4 e5:4', 56), (24, 'c#5:12', 50)):
        q = line(x, 12)
        for i, (t, l, p) in enumerate(q): end = i == len(q) - 1; pn.note(b * M + t + (0.5 if end else 0), l, p, v + 12 + (5 if t % M == 0 else 0) - (7 if end else 0) + (p - 76) * 0.25, 2.6 if end else 1.25)
    for t, p, v in ((1 * M, 50, 50), (4 * M, 45, 46), (9 * M, 38, 52), (13 * M, 53, 44), (16 * M, 48, 46), (20 * M, 43, 48), (21 * M, 45, 46), (26 * M + 2, 38, 58), (26 * M + 2.1, 26, 50)): pn.note(t, 22, p, v + 8, 1.0)
    for b, ln, ps in ((1, 26, (50, 57)), (4, 24, (45, 57)), (9, 34, (50, 57)), (13, 28, (53, 60)), (16, 30, (48, 55)), (21, 40, (45, 57)), (26, 22, (50, 57))): [far.note(b * M, ln, p, 60, 1.0) for p in ps]; far.hair(b * M, b * M + ln * 0.4, -14, 0); far.hair(b * M + ln * 0.4, b * M + ln, 0, -20)
    return s


def quicker(notes, pr, step, way=(0, -1, -2, -1)):
    """The same tune in smaller coin: every note is broken into the tones of its chord that lie below it."""
    out = []
    for t, l, p in notes:
        low = [q for q in tones(chord_at(pr, t), p - 13, p - 2)][::-1]; k = 0
        for i in range(max(1, int(round(l / step)))): o = way[i % len(way)] if l > step else 0; out.append((t + i * step, step, p if o == 0 or not low else low[min(len(low), -o) - 1]))
    return out

MARCH_ = 'e4:4 g4:2 a4:2 a#4:2 b4:4 b4:2 | d5:4 b4:2 a4:2 b4:8 | c#5:4 e5:2 f#5:2 e5:4 c#5:4 | g5:4 e5:2 c#5:2 a#4:8 | b4:4 e5:2 f#5:2 g#5:6 e5:2 | f5:4 g#5:2 f5:2 c#5:8 | c#5:3 d#5:1 e5:4 d#5:3 c#5:1 b4:4 | e5:8 r:8'
@song
def boss_mack():
    # a showman's march that cannot stop. Every eight bars it is wound up one more turn: the key climbs (E, F, G, A flat, B flat, B, D flat - and the next one would be E again, so there is no end), and the coins get smaller: quarters, eighths, a gallop, triplets, sixteenths.
    # There is a broad tune for the horns, but it never gets the stage to itself
    s = Piece('boss_mack', 150, 60, '止まらない男', seed=33); M = 16; UP = (0, 1, 3, 4, 6, 7, 9); S = [4 * M + i * 8 * M for i in range(7)]
    ch8 = 'E | E7 | A | A#dim7 | E/B | C#7 | F#7 B7 | E'; pr0 = prog(ch8); tune = line(MARCH_); broad = line('b4:8 g#5:8 | f#5:4 e5:4 d5:8 | c#5:8 a5:8 | g5:12 e5:4 | e5:8 b5:8 | b5:6 g#5:2 f5:8 | e5:8 d#5:8 | e5:8 r:8')
    h = prog('B7 | B7 | E/B | B7')
    for i, u in enumerate(UP): nx = UP[i + 1] if i < 6 else 12; q = moved(pr0, S[i], u); q = q[:-1] + [(q[-1][0], 8, q[-1][2]), (q[-1][0] + 8, 8, ((11 + nx) % 12, QUAL['7'], (11 + nx) % 12))]; h += q
    s.harm = h; P = lambda i: moved(pr0, 0, UP[i])
    t1, t2, hn, tb, tu = s.part('trumpets', TRUMPET, -3, 78, 66, hall=0.08), s.part('trumpets below', TRUMPET, -7.5, 90, 66, hall=0.08), s.part('horns', HORN, -5.5, 96, 80, hall=0.12), s.part('trombones', TROMBONE, -4.5, 106, 66, hall=0.08), s.part('tuba', TUBA, -5.5, 62, 56); pc, fl, cl, sx = s.part('piccolo', PICCOLO, -7.5, 44, 80, hall=0.08), s.part('flute', FLUTE, -11, 38, 80), s.part('clarinets', CLARINET, -7.5, 30, 70), s.part('saxophones', SAX, -8, 52, 60)
    v1, v2, va, vc, cb = s.part('violins 1', VN1, -5, 40, 76, hall=0.1), s.part('violins 2', VN2, -10, 50, 72), s.part('violas', VLA_, -10, 74, 72), s.part('cellos', CELLO, -8, 82, 60), s.part('basses', CBS, -8.5, 66, 54); xy, gk = s.part('xylophone', XYLO, -8.5, 86, 60), s.part('glockenspiel', GLOCK, -13, 100, 90)
    sn, kit, cy, bd, tim, orc = s.part('marching snares', MARCH, -8, 58, 50, kit=True), s.part('drums', 0, -10, 70, 44, kit=True), s.part('marching cymbals', CYMS, -13, 74, 70, kit=True), s.part('big drum', ORCH, -8.5, 60, 60, kit=True), s.part('timpani', TIMP, -9, 62, 72), s.part('plates', ORCH, -13, 74, 80, kit=True)
    st = lambda p, q, at, u, v, l=0.7: [p.note(at + t, ln, n + u, v + (8 if t % 16 == 0 else 4 if t % 8 == 0 else 0), l if ln <= 4 else 0.88) for t, ln, n in q]

    # step right up: the drums, and a fanfare on the way in
    fan = line('r:16 | r:8 b4:2 b4:2 b4:4 | e5:6 b4:2 e5:2 g#5:6 | f#5:8 b5:2 b5:2 b5:4'); st(t1, fan, 0, 0, 96); st(t2, line('r:16 | r:8 f#4:2 f#4:2 f#4:4 | b4:6 g#4:2 b4:2 e5:6 | d#5:8 f#5:2 f#5:2 f#5:4'), 0, 0, 90); st(tb, line('r:16 | r:8 d#4:2 d#4:2 d#4:4 | g#4:6 e4:2 g#4:2 b4:6 | a4:8 d#4:2 d#4:2 d#4:4'), 0, 0, 90); st(tu, line('b1:4 r:4 f#1:4 r:4 | b1:4 r:4 f#1:4 r:4 | b1:4 r:4 b1:4 r:4 | b1:4 f#1:4 b1:2 b1:2 b1:4'), 0, 0, 92); st(vc, line('b2:4 r:4 f#2:4 r:4 | b2:4 r:4 f#2:4 r:4 | b2:4 r:4 b2:4 r:4 | b2:4 f#2:4 b2:2 b2:2 b2:4'), 0, 0, 92)
    # the pick-up into every new key: its fifth, three times
    for i in range(7):
        n = 71 + (UP[i + 1] if i < 6 else 0); n -= 12 if n > 79 else 0; [(t1.note(S[i] + 7 * M + 8 + t, l, n, 96, 0.7), t2.note(S[i] + 7 * M + 8 + t, l, n - 5, 88, 0.7), tb.note(S[i] + 7 * M + 8 + t, l, n - 12, 88, 0.7), v1.note(S[i] + 7 * M + 8 + t, l, n + 12, 84, 0.7)) for t, l in ((0, 2), (2, 2), (4, 4))]
    # 1 low and boastful  2 bright  3 in eighths
    st(tb, tune, S[0], 0, 96); st(sx, tune, S[0], 0, 86); st(hn, under_line(tune, pr0), S[0], 0, 82); [st(t2, line('r:8 b4:2 b4:2 b4:4'), S[0] + b * M, (0, 0, -2, -1, 0, 1, 0, 0)[b] if b in (1, 3, 5) else 0, 74) for b in (1, 3)]
    st(t1, tune, S[1], 1, 98); st(t2, under_line(tune, pr0), S[1], 1, 88); st(cl, quicker(tune, pr0, 2), S[1], 1, 80); st(tb, broad, S[1], 1 - 12, 78)
    st(t1, tune, S[2], 3, 98); st(t2, under_line(tune, pr0), S[2], 3, 88); st(v1, quicker(tune, pr0, 2, (0, 0, -1, -1)), S[2], 15, 90); st(cl, quicker(tune, pr0, 2, (0, 0, -1, -1)), S[2], 3, 82); st(sx, broad, S[2], 3 - 12, 84); st(xy, quicker(tune, pr0, 2), S[2], 15, 76); st(pc, quicker(tune, pr0, 2, (0, 0, -1, -1)), S[2], 15, 72); st(fl, quicker(tune, pr0, 2), S[2], 15, 76); sing(fl, broad, S[3], 16, 82, 1.0, swell=0.3); st(fl, quicker(broad, pr0, 4 / 3), S[4], 18, 76, 0.9); st(fl, quicker(tune, pr0, 1), S[5], 19, 78, 0.9); st(fl, broad, S[6], 21, 86, 0.95)
    # 4 the broad tune - with sixteenths climbing all over it
    sing(hn, broad, S[3], 4 - 12, 92, 1.0, swell=0.4); sing(v1, broad, S[3], 4, 92, 1.0, swell=0.4); sing(vc, broad, S[3], 4 - 12, 86, 1.0, swell=0.4); st(xy, quicker(tune, pr0, 1), S[3], 16, 76, 0.9); st(cl, quicker(tune, pr0, 1), S[3], 4, 74, 0.9)
    # 5 both together, and triplets
    st(tb, tune, S[4], 6 - 12, 98); st(sx, tune, S[4], 6 - 12, 88); sing(t1, broad, S[4], 6 - 12, 98, 0.97, swell=0.3); sing(v1, broad, S[4], 6, 92, 1.0, swell=0.3); st(xy, quicker(tune, pr0, 4 / 3), S[4], 6, 78, 0.9); st(cl, quicker(tune, pr0, 4 / 3), S[4], 6, 78, 0.9); st(pc, quicker(broad, pr0, 4 / 3), S[4], 18, 74, 0.9)
    # 6 sixteenths  7 and the last screw
    st(t1, tune, S[5], 7 - 12, 100); st(hn, tune, S[5], 7 - 12, 94); st(t2, under_line(tune, pr0), S[5], 7 - 12, 90); st(v1, quicker(tune, pr0, 1, (0, 0, -1, -1)), S[5], 7, 92, 0.85); st(xy, quicker(tune, pr0, 1), S[5], 7, 80, 0.9); sing(tb, broad, S[5], 7 - 24, 90, 0.97, swell=0.3); st(pc, tune, S[5], 19, 78); sing(sx, broad, S[5], 7 - 12, 84, 0.97, swell=0.3)
    st(t1, tune, S[6], 9 - 12, 104); st(hn, broad, S[6], 9 - 12, 98, 0.95); st(t2, under_line(tune, pr0), S[6], 9 - 12, 92); st(tb, [(t + 8, l, n) for t, l, n in tune if t < 6.5 * M and chord_at(pr0, t + 8) == chord_at(pr0, t)], S[6], 9 - 12, 94); st(v1, quicker(tune, pr0, 1), S[6], 9, 96, 0.85); st(xy, quicker(tune, pr0, 1, (0, -1, 0, -2)), S[6], 9, 84, 0.9); st(pc, quicker(tune, pr0, 1, (0, 0, -1, -1)), S[6], 9 if 9 + 80 > 88 else 21, 80, 0.9); st(cl, quicker(broad, pr0, 1), S[6], 9 - 12, 80, 0.9); st(gk, broad, S[6], 9 + 12, 74, 1.0); st(sx, broad, S[6], 9 - 12, 88, 0.95)
    for i, b in ((1, 1), (1, 3), (2, 1), (2, 5), (4, 1), (5, 3)): n = 71 + UP[i] + (12 if UP[i] < 5 else 0); c = chord_at(h, S[i] + b * M + 8); n = min([p for p in tones(c, 80, 96)], key=lambda p: abs(p - n)); [pc.note(S[i] + b * M + 8 + k, 1, n + (0 if k % 2 == 0 else 2 if (n + 2 - c[0]) % 12 != 1 else 1), 74, 0.95) for k in range(7)]

    # oom-pah, faster and faster
    for i in range(7):
        for st_, ln, c in [q for q in h if S[i] <= q[0] < S[i] + 8 * M]:
            r = 28 + (c[2] - 28) % 12; r5 = r + 7 if (c[2] + 7 - c[0]) % 12 in c[1] else r + 6 if (c[2] + 6 - c[0]) % 12 in c[1] else r; r5 = r5 - 12 if r5 > 38 else r5; hi = tones(c, 57, 72)
            for t in range(0, ln, 2):
                b8 = t % 8; big = r if b8 < 4 else r5
                if b8 in (0, 4): tu.note(st_ + t, 3 if i < 4 else 2, big + (12 if big < 30 else 0), 96 if b8 == 0 else 86, 0.75); cb.note(st_ + t, 2, big if big >= 28 else big + 12, 92, 0.75)
                elif i >= 2: tu.note(st_ + t, 2, big + (12 if big < 30 else 0) + (12 if i >= 5 else 0), 74, 0.7); cb.note(st_ + t, 2, big if big >= 28 else big + 12, 78, 0.7)
                if b8 in (2, 6) or (i < 2 and b8 in (2, 6)): [p.note(st_ + t, 1.6, n, 82, 0.7) for p, q in ((va, hi[:2]), (v2, hi[1:3])) for n in q]
                if i not in (3,) and b8 in (2, 6) and i < 5: [hn.note(st_ + t, 1.4, n, 70, 0.7) for n in hi[:2]] if i not in (0,) else None
                if i >= 4: [(vc.note(st_ + t + k, 1, r + 12 + (12 if b8 in (2, 6) else 0), 90 if k == 0 else 74, 0.75)) for k in (0, 1)]
                elif i < 3: vc.note(st_ + t, 2, big + 12 + (12 if b8 in (2, 6) else 0), 88 if b8 % 4 == 0 else 76, 0.7)
            tim.note(st_, 3, 38 + (c[2] - 38) % 12, 84 + i * 3) if i > 0 else None; (tim.note(st_ + 4, 2, 38 + (c[2] - 38) % 12, 62 + i * 3), tim.note(st_ + 6, 2, 38 + (c[2] - 38) % 12, 70 + i * 3)) if i > 3 else None
    # the drum corps: how full the bar is
    fill = ('X..xX.x.X..xX.xx', 'X..xX.xxX..xX.xx', 'X.xxX.xxX.xxX.xx', 'X.xxX.xxX.xxXxxx', 'X.xxXxxxX.xxXxxx', 'XxxxX.xxXxxxX.xx', 'XxxxXxxxXxxxXxxx')
    drum(sn, 0, 4, (38, 'X.xxX.xxX.xxX.xx', 96), (50, 'X.......X.......', 72)); [(bd.note(b * 16 + t, 4, 36, v, 1.0), cy.note(b * 16 + t, 3, 70, v - 30, 1.0)) for b in range(4) for t, v in ((0, 96), (8, 84))]; roll(sn, 3 * M + 8, 8, 38, 60, 108)
    for i in range(7):
        drum(sn, S[i], 8, (38, fill[i], 92 + i * 1.5)); [bd.note(S[i] + b * M + t, 3, 36, 96 if t == 0 else 84, 1.0) for b in range(8) for t in ((0, 8) if i < 4 else (0, 6, 8, 14))]; [cy.note(S[i] + b * M + t, 2, 70, 58 + i * 3, 1.0) for b in range(8) for t in ((0, 8) if i in (0, 3) else (4, 12) if i < 5 else (0, 4, 8, 12))]; orc.note(S[i], 8, 57, 90 + i * 2, 1.0); roll(sn, S[i] + 7 * M + 8, 8, 38, 50, 112)
        drum(kit, S[i], 8, (HAT, 'x.x.x.x.x.x.x.x.' if i < 4 else 'xoxoxoxoxoxoxoxo', 46 + i * 2), (KICK, 'X...X...X...X...' if i > 1 else 'X.......X.......', 88))
    s.shape = [(0, 2.5), (4, 2), (20, 0.5), (36, 0), (59.6, 0), (60, 2.5)]
    return s


def backwards(notes, n): return sorted((n - t - l, l, p) for t, l, p in notes)

@song
def boss_kinton():
    # the last battle, against somebody who wants time to run back. First the song of the game; then the same song from its last note to its first (it is a different one, short-long instead of long-short, and as beautiful); then both against each other.
    # Then only a violin and a piano are left: the violin goes forward, the piano back. And from there everybody gets up
    s = Piece('boss_kinton', 132, 84, '時をもどす願い', seed=34, bar16=12, room=(3.0, 1.0)); M = 12; I, A, B, C, D, E = [x * M for x in (0, 4, 20, 36, 52, 68)]
    T = line(A1.replace(' ', ' ')) + [(t + 96, l, p) for t, l, p in line(A2)]; R_ = backwards(T, 192); hT = prog(H1.replace('A#', 'Bb') + ' | ' + H2.replace('A#', 'Bb'), 12); hR = prog('Dm | A7 | Gm | Dm | C7 | Bb | F | F | Dm | A7 Gm | Bbmaj7 | Dm | A7 | Gm | Dm | Dm', 12)
    hE = prog('Dm | Bb | Gm | A7 | Dm/F | Bbmaj7 | Gm A7 | Bb C | F | F/A | Bb | C7 | Dm/A | Gm | A7sus4 A7 | Dm', 12); minor = {2, 4, 5, 7, 9, 10, 0, 1}
    h = s.harm = prog('Dm | Dm | Dm | A7', 12) + moved(hT, A) + moved(hR, B) + moved(hT, C) + moved(hT[:9], D) + moved(prog('Bb | Bb | Gm | Gm | Em7b5 | A7sus4 | A7 | A7', 12), D + 96) + moved(hE, E); h = s.harm = sorted(h, key=lambda q: q[0]); RT, RE = bend(R_, hT, minor), bend(R_, hE, minor)
    t1, hn, tb, tu = s.part('trumpets', TRUMPET, -3.5, 78, 80, hall=0.18), s.part('horns', HORN, -3, 96, 92, hall=0.2), s.part('trombones', TROMBONE, -6, 106, 80, hall=0.15), s.part('tuba', TUBA, -9.5, 62, 70, hall=0.05); sop, ten = s.part('choir', CHOIR, -4.5, 58, 116, hall=0.4), s.part('choir below', CHOIR, -7.5, 72, 116, hall=0.4)
    v1, v2, va, vc, cb = s.part('violins 1', VN1, -2.5, 40, 86, hall=0.18), s.part('violins 2', VN2, -8, 50, 80, hall=0.08), s.part('violas', VLA_, -8, 74, 80, hall=0.08), s.part('cellos', CELLO, -6, 82, 72, hall=0.08), s.part('basses', CBS, -6, 66, 62); ob, bn, cl = s.part('oboe', ENGLISH, -9, 52, 84, hall=0.15), s.part('bassoon', BASSOON, -9, 78, 76, hall=0.1), s.part('clarinet', CLARINET, -9, 44, 80, hall=0.1)
    sv, pn = s.part('solo violin', VIOLIN, -2.5, 54, 100, hall=0.42), s.part('piano', PIANO, -4, 70, 90, hall=0.35); hp, bell = s.part('harp', HARP, -10, 30, 96, hall=0.2), s.part('bell', CHURCH, -10, 64, 110, hall=0.4); tim, kit, bd, orc, rl = s.part('timpani', TIMP, -7, 62, 80, hall=0.08), s.part('snare', MARCH, -12, 60, 60, kit=True), s.part('big drum', ORCH, -9, 60, 80, kit=True), s.part('plates', ORCH, -11.5, 72, 90, kit=True), s.part('growing cymbal', CYMS, -13, 76, 90, kit=True); clk = s.part('clock', 0, -17, 70, 50, kit=True); st = [s.part(n, p, d, pan, 104, hall=0.15) for n, p, d, pan in (('slow cellos', VCSS, -10, 84), ('slow violas', VLAS, -11, 72), ('slow violins', VN2S, -11, 50))]
    low = lambda c, lo=28: lo + (c[2] - lo) % 12; seg = lambda a, b: [q for q in h if a <= q[0] < b]

    def engine(a, b, v, full):                                              # the wheel under it: six quick notes in a bar, the timpani on one
        for st_, ln, c in seg(a, b):
            r = low(c); f5 = 7 if (c[2] + 7 - c[0]) % 12 in c[1] else 8 if (c[2] + 8 - c[0]) % 12 in c[1] else 9; o3 = [n for n in tones(c, r + 13, r + 23)][0] - r
            for i, k in enumerate((0, f5, 12, o3, 12, f5)[:ln // 2]): vc.note(st_ + i * 2, 2, r + 12 + k - (12 if r + 12 + k > 62 else 0), v + (10 if i == 0 else 0), 0.78); cb.note(st_ + i * 2, 2, r + (12 if i in (2, 4) and full else 0), v + (8 if i == 0 else -6), 0.8)
            up = tones(c, 55, 72); [(va.note(st_ + i * 2, 2, up[(1, 0, 1, 0, 1, 0)[i]], v - (0 if i % 2 == 0 else 10), 0.78), v2.note(st_ + i * 2, 2, up[(2, 3, 2, 3, 2, 3)[i] if len(up) > 3 else 2 - i % 2], v - (0 if i % 2 == 0 else 10), 0.78)) for i in range(ln // 2)] if full else None
            tim.note(st_, 3, 38 + (c[2] - 38) % 12, v + 8); (tim.note(st_ + 8, 2, 38 + (c[2] - 38) % 12, v - 18), tim.note(st_ + 10, 2, 38 + (c[2] - 38) % 12, v - 12)) if ln == 12 else None
    # the bell. Something very large begins to turn
    for b in range(4): x = 50 if b < 3 else 45; bell.note(b * M, 12, x, 84 - 4 * b); bell.note(b * M, 12, x + 12, 66 - 4 * b); [st[i].note(b * M, 12, p, 66, 1.02) for i, p in enumerate((50, 57, 65) if b < 3 else (49, 57, 64))]
    engine(I, A, 82, False); swell_cym(rl, 2 * M, A, 24, 108); roll(tim, 3 * M, 12, 45, 60, 106); hold(hn, [(2 * M, 12, 57), (3 * M, 12, 61), (2 * M, 12, 62), (3 * M, 12, 64)], 0, 78)
    # forward
    engine(A, B, 88, True); a1, a2 = cut(T, 0, 96), cut(T, 96, 192, 96); sing(hn, a1, A, 0, 98, 0.98, swell=0.4); sing(tb, a1, A, -12, 86, 0.98, swell=0.4); sing(t1, a2, A, 0, 96, 0.98, swell=0.4); sing(hn, under_line(a2, hT), A, 0, 88, 0.98, swell=0.4); sing(v1, a2, A, 12, 92, 1.0, swell=0.4); sing(tb, line('c4:12 | a3:12 | d4:12 | e4:12 | f4:12 | d4:12 | e4:12 | d4:12', 12), A + 96, 0, 82, 0.98)
    ringing(v1, seg(A, A + 96), 65, 90, (0, 1, 2, 3, 2, 1), 2, 74, 0, 0.95, 6)
    # and the same way back
    b1, b2 = cut(R_, 0, 96), cut(R_, 96, 192, 96); sing(vc, b1, B, -12, 96, 1.0, arc=12, swell=0.8); sing(bn, b1, B, -12, 84, 1.0); sing(hn, by(b1, -12), B, 0, 70, 1.0, swell=0.5); sing(v1, b2, B, 0, 92, 1.0, arc=12, swell=0.8); sing(ob, b2, B, 0, 84, 1.0, swell=0.6); sing(vc, under_line(by(b2, -12), hR), B, 0, 84, 1.0, swell=0.6)
    chB = lead_voices(hR, [(50, 62), (57, 69), (62, 76)], mind=[R_, by(R_, -12)]); [hold(p, q, B, 74, 1.02) for p, q in zip((ten, ten, sop), chB)]; [p.ride((20, -7), (24, -2), (27, -5), (32, 0), (36, 2)) for p in (sop, ten)]
    for st_, ln, c in seg(B, C): r = low(c); cb.note(st_, ln, r, 82, 0.98); tim.note(st_, 4, 38 + (c[2] - 38) % 12, 74); (tim.note(st_ + 10, 2, 38 + (c[2] - 38) % 12, 54) if ln == 12 else None); ringing(hp, [(st_, ln, c)], 50, 84, (5, 4, 3, 2, 1, 0), 2, 74, 0, 1.3); [va.note(st_ + i * 2, 2, tones(c, 55, 67)[(i // 2) % 2], 74 - (i % 2) * 8, 0.85) for i in range(ln // 2)] if st_ >= B + 96 else None
    swell_cym(rl, C - 24, C, 20, 112); roll(tim, C - 12, 12, 38, 50, 108)
    # one against the other
    engine(C, D, 92, True); sing(t1, T, C, 0, 98, 0.97, swell=0.3); sing(v1, T, C, 12, 96, 1.0, swell=0.3); sing(hn, RT, C, -12, 100, 0.97, swell=0.3); sing(tb, RT, C, -12, 92, 0.97, swell=0.3); sing(cl, under_line(T, hT), C, 0, 84, 0.98); chC = lead_voices(hT, [(57, 69), (62, 74)], mind=[T, by(RT, -12)]); [hold(p, q, C, 78, 1.0) for p, q in zip((ten, sop), chC)]
    for st_, ln, c in seg(C, D): tu.note(st_, ln - 1, low(c, 31), 84, 0.95)
    drum(kit, C, 16, (38, 'X.xxX.', 84), (50, 'X.....', 70), bar=12); [bd.note(C + b * M, 6, 36, 92, 1.0) for b in range(16)]
    # only two are left
    sing(sv, by(a1, 12), D, 0, 84, 1.02, arc=13, swell=1.0); sing(sv, line('d6:4 f6:8 | a5:4 a#5:4 f6:4 | d6:4 g6:8 | f6:4 d6:4 a#5:4 | g5:4 a#5:4 d6:4 | e6:8 d6:4 | c#6:12 | ~:8 r:4', 12), D + 96, 0, 88, 1.02, arc=13, swell=0.8)
    for t, l, p in bend(cut(R_, 0, 96), hT[:9], minor): pn.note(D + t, l, p, 74 + (6 if t % M == 0 else 0), 1.15)
    for st_, ln, c in seg(D, E): r = low(c, 33); pn.note(st_, ln, r, 66, 1.05); [pn.note(st_ + 4 + i * 4 if ln == 12 else st_ + 4, 4, p, 54 - i * 4, 1.3) for i, p in enumerate(tones(c, r + 7, r + 19)[:2 if ln == 12 else 1])]
    for t in range(0, 11 * M, 4): clk.note(D + t, 1, WOOD_HI if t % 12 else WOOD_LO, 44 if t % 12 == 0 else 34, 1.0, False)
    for i in range(48): clk.note(D + 12 * M + i, 1, WOOD_HI, 34 + i, 1.0, False) if i % 2 == 0 or i > 23 else None
    q = lead_voices([q_ for q_ in moved(seg(D + 96, E), -D - 96)], [(48, 60), (55, 67), (62, 74)]); [hold(p, v, D + 96, 64, 1.03) for p, v in zip(st, q)]; [p.ride((52, -20), (60, -16), (64, -4), (68, 3)) for p in st]; st[0].hair(0, 4 * M - 1, 0, 2); cb.note(D + 12 * M, 48, 33, 70, 1.0); cb.hair(D + 12 * M, E - 1, -16, 0); cb.hair(E - 0.9, E - 0.5, 0, 0); roll(tim, D + 13 * M, 36, 45, 24, 112); swell_cym(rl, D + 14 * M, E, 18, 116); roll(kit, D + 14 * M, 24, 38, 24, 104)
    hold(ten, [(D + 13 * M, 36, 57), (D + 13 * M, 36, 64)], 0, 70); ten.hair(D + 13 * M, E - 1, -16, 2); hold(hn, [(D + 14 * M, 23, 57), (D + 14 * M, 23, 61)], 0, 80); hn.hair(D + 14 * M, E - 1, -16, 0); gliss(hp, E - 10, 10, 57, 93, scale('d', 'harm'), 86)
    # everybody
    engine(E, 84 * M, 98, True); sing(t1, T, E, 0, 106, 0.97, swell=0.3); sing(v1, T, E, 12, 102, 1.0, swell=0.3); sing(sop, T, E, 0, 98, 1.0, swell=0.4); sing(hn, RE, E, -12, 102, 0.97, swell=0.3); sing(tb, RE, E, -12, 94, 0.97, swell=0.3); sing(ob, under_line(T, hE), E, 0, 90, 0.98); sing(cl, under_line(T, hE), E, 0, 86, 0.98); hold(ten, lead_voices(hE, [(55, 67)], mind=[T, by(RE, -12)])[0], E, 88, 1.0)
    for st_, ln, c in seg(E, 84 * M): tu.note(st_, ln - 1, low(c, 31), 92, 0.95); (bell.note(st_, 12, 62 + (c[0] - 62) % 12, 78), bd.note(st_, 6, 36, 98, 1.0)) if st_ % M == 0 else None
    ringing(hp, seg(E, 84 * M), 50, 84, (0, 2, 3, 4, 5, 4), 2, 80, 0, 1.3); drum(kit, E, 16, (38, 'X.xxXx', 92), (50, 'X.....', 78), bar=12)
    for x, v in ((A, 92), (A + 96, 90), (C, 100), (C + 96, 96), (E, 106), (E + 96, 104), (84 * M - 24, 96)): orc.note(x, 10, 57, v, 1.0)
    roll(kit, A + 96 - 12, 12, 38, 40, 90); s.shape = [(0, 2), (4, 1.5), (20, 1.5), (34, 1), (36, 0), (52, 0), (52.5, 1.2), (64, 1.2), (68, -0.5), (83, -0.5), (84, 1.5)]
    return s


MORNING = 'a4:4 d5:4 e5:4 | f#5:8 e5:4 | d5:4 g5:4 f#5:4 | e5:8 c#5:4 | a4:4 d5:4 e5:4 | f#5:8 a5:4 | g5:4 f#5:4 e5:4 | d5:12'; MORNING2 = 'f#5:4 b5:4 a5:4 | g5:8 f#5:4 | e5:4 a5:4 g5:4 | f#5:8 d5:4 | b4:4 e5:4 f#5:4 | g5:8 b5:4 | a5:4 g5:4 c#5:4 | d5:12'
@song
def dawn():
    # everybody wakes. One piano plays the lullaby; a cello takes the song of the game, in major at last, and the piano goes on answering with splinters of the lullaby; once more, for four bars, the old sorrow.
    # Then the discovery the whole game was written for: slowed down, the five notes of the lullaby are exactly the ground under the great song. Choir, horns and bells have the lullaby, everybody else the song. It comes home, and the one piano says good night to the good night
    s = Piece('dawn', 86, 54, 'おはよう', seed=35, bar16=12, tempo=[(0, 84), (8, 88), (30, 88), (31.9, 74), (32.1, 86), (46, 87), (48, 80), (50, 74), (53, 64), (54, 74)], room=(3.0, 1.0)); M = 12; P1, P2, P3, P4, P5, P6 = [x * M for x in (8, 16, 24, 32, 40, 48)]; maj = {2, 4, 6, 7, 9, 11, 1}
    lul = line('a5:8 f#5:4 | g5:8 e5:4 | d5:8 a4:4 | d5:12 | a5:8 f#5:4 | b5:8 g5:4 | f#5:4 e5:4 c#5:4 | d5:12', 12); T1, T2 = line(MORNING, 12), line(MORNING2, 12)
    h0, h1, h2 = prog('D | A/C# | Bm7 | D/A | D/F# | G | D/A A7 | D', 12), prog('D | D/F# | G | A7 | D | Bm7 | G A7 | D', 12), prog('Bm | G | A7 | D/F# | Em7 | G | A7sus4 A7 | D', 12); hb = prog('D7/F# | G | F7/A | Bb | Dm/A | Gm7 | Em7b5 | A7sus4 A7', 12)
    H1_, H2_ = prog('D | D/F# | G | A7 | Bm7 | F#m7 | G A7 | D', 12), prog('Bm | Em7 | A7 | D/F# | Em7 | G6 | A7sus4 A7 | D', 12); late = lambda q: [(t + 2, l - 2, c) if t == 6 * M + 6 else (t, l + 2, c) if t == 6 * M else (t, l, c) for t, l, c in q]; h2, H2_ = late(h2), late(H2_); hc = prog('G/D | Gm6/D | D | A7/D | D | D', 12)
    h = s.harm = h0 + moved(h1, P1) + moved(h2, P2) + moved(hb, P3) + moved(H1_, P4) + moved(H2_, P5) + moved(hc, P6)
    slow1 = line('a5:12 | f#5:12 | g5:12 | e5:12 | d5:8 a5:4 | f#5:12 | g5:8 e5:4 | d5:12', 12); slow2 = line('f#5:12 | g5:12 | a5:12 | f#5:12 | g5:12 | e5:12 | d5:8 c#5:4 | d5:12', 12); slow = slow1 + later(slow2, 8 * M)      # the lullaby in giant's steps, twice, and then once more after two rising notes
    pn, ce, gk, hp = s.part('piano', PIANO, -4.5, 60, 90, hall=0.4), s.part('celesta', CELESTA, -12, 40, 100, hall=0.4), s.part('glockenspiel', GLOCK, -17, 92, 100, hall=0.4), s.part('harp', HARP, -9, 30, 96, hall=0.25)
    sc, v1s, v2s, vas, vcs, cbs = s.part('solo cello', CELLO, -4.5, 76, 100, hall=0.35), s.part('slow violins 1', VN1S, -6, 42, 100, hall=0.2), s.part('slow violins 2', VN2S, -9.5, 52, 100, hall=0.15), s.part('slow violas', VLAS, -9, 74, 100, hall=0.15), s.part('slow cellos', VCSS, -8.5, 84, 96, hall=0.15), s.part('slow basses', CBSS, -7, 66, 84, hall=0.05)
    v1, v2, va, vc, cb = s.part('violins 1', VN1, -2, 40, 90, hall=0.2), s.part('violins 2', VN2, -6, 50, 88, hall=0.15), s.part('violas', VLA_, -9, 74, 86, hall=0.1), s.part('cellos', CELLO, -8.5, 82, 80, hall=0.1), s.part('basses', CBS, -7.5, 66, 66)
    fl, ob, cl, bn = s.part('flutes', FLUTE, -9, 46, 96, hall=0.25), s.part('oboe', ENGLISH, -11, 54, 92, hall=0.2), s.part('clarinet', CLARINET, -9.5, 44, 90, hall=0.2), s.part('bassoon', BASSOON, -13, 78, 86, hall=0.15); t1, hn, tb, tu = s.part('trumpets', TRUMPET, -7.5, 80, 92, hall=0.25), s.part('horns', HORN, -4, 96, 100, hall=0.3), s.part('trombones', TROMBONE, -10.5, 106, 90, hall=0.2), s.part('tuba', TUBA, -12.5, 62, 76, hall=0.05)
    aah, low = s.part('choir', CHOIR, -4, 60, 116, hall=0.45), s.part('choir below', CHOIR, -8.5, 72, 116, hall=0.45); tb_, bell = s.part('tubular bells', TUBULAR, -11, 88, 110, hall=0.45, cents=18), s.part('great bell', CHURCH, -13, 64, 110, hall=0.4); tim, pl, rl = s.part('timpani', TIMP, -10, 62, 84, hall=0.1), s.part('plates', ORCH, -14, 74, 96, kit=True), s.part('growing cymbal', CYMS, -16, 78, 96, kit=True)
    bass = lambda c, lo=33: lo + (c[2] - lo) % 12

    # one piano
    sing(pn, lul, 0, 0, 76, 1.2, arc=8, swell=0, gap=99); pn.note(P1, 10, 74, 58, 1.0)
    for st, ln, c in h0: r = bass(c, 38); pn.note(st, ln, r, 54, 1.05); u = tones(c, r + 5, r + 17); (ringing(pn, [(st, ln, c)], r + 5, r + 17, (1, 2, 3, 2) if len(u) > 3 else (0, 1, 2, 1), 4 if st < 4 * M else 2, 42, 0, 1.4) if st else None) if ln == 12 else pn.note(st + 2, 4, u[1], 42, 1.2)
    # the cello has the song, the piano has the memory
    sing(sc, T1, P1, -12, 88, 1.0, arc=11, swell=0.9)
    for t, l, p in line('r:12 | r:4 a5:4 f#5:4 | r:12 | r:4 g5:4 e5:4 | r:12 | r:4 d6:4 b5:4 | r:12 | a5:4 f#5:2 g5:2 e5:4', 12): pn.note(P1 + t, l, p, 72, 1.6)
    for st, ln, c in moved(h1, P1): r = bass(c, 38); ringing(pn, [(st, ln, c)], r, r + 19, (0, 2, 3, 4, 3, 2) if ln == 12 else (0, 2, 3), 2, 52, 0, 1.6, 6)
    q = lead_voices(h1[4:], [(50, 62), (57, 69), (62, 74)], mind=[T1, by(T1, -12)]); [hold(p, v, P1, 62, 1.03) for p, v in zip((vcs, vas, v2s), q)]; [(p.hair(P1 + 4 * M, P1 + 7 * M, -14, -4), p.hair(P1 + 7 * M, P2, -4, -1), p.hair(P2 + 0.1, P2 + 0.5, 0, 0)) for p in (vcs, vas, v2s)]; cbs.note(P1 + 6 * M, 6, 43, 56); cbs.note(P1 + 6 * M + 6, 6, 45, 58); cbs.note(P1 + 7 * M, 12, 38, 60)
    # the violins take it over
    sing(v1s, T2, P2, 0, 86, 1.03, arc=11, swell=0.8); sing(v1, T2, P2, 0, 76, 1.0, arc=11, swell=0.8); sing(cl, under_line(T2, h2), P2, 0, 74, 1.0, swell=0.6); sing(hn, slow2, P2, -12, 72, 1.0, swell=0.6); q = lead_voices(h2, [(50, 62), (55, 67), (59, 71)], mind=[T2, by(slow2, -12)]); [hold(p, v, P2, 70, 1.03) for p, v in zip((vcs, vas, v2s), q)]
    ringing(hp, moved(h2, P2), 50, 81, (0, 2, 3, 4, 5, 4), 2, 70, 0, 1.8); sing(fl, line('r:12 | r:4 b5:4 d6:4 | r:12 | r:4 a5:4 d6:4 | r:12 | r:4 d6:4 e6:4 | r:12 | a6:4 f#6:2 g6:2 e6:4', 12), P2, 0, 76, 1.0, swell=0.4); ce.note(P3, 8, 86, 60, 1.6, False)
    for st, ln, c in moved(h2, P2): cbs.note(st, ln, bass(c, 33), 70, 0.98)
    for st, ln, c in moved(h2, P2): ringing(pn, [(st, ln, c)], bass(c, 45), 69, (0, 1, 2, 3, 2, 1), 2, 46, 0, 1.4, 6)
    # higher, and higher - and then for four bars it is night again
    song_ = line('f#5:4 g5:4 a5:4 | b5:8 g5:4 | a5:4 bb5:4 c6:4 | d6:8 bb5:4 | a5:12 | bb5:8 d6:4 | g5:4 bb5:4 d6:4 | d6:6 c#6:6', 12); sing(aah, song_, P3, 0, 84, 1.03, arc=8, swell=0.5, gap=99); up = line('a5:12 | g5:8 d6:4 | c6:12 | bb5:8 f6:4 | f6:8 d6:4 | d6:12 | e6:4 g6:4 bb6:4 | a6:12', 12); sing(v1, up, P3, 0, 84, 1.0, swell=0.6, gap=99); sing(v1s, up, P3, 0, 82, 1.03, swell=0.6, gap=99)
    q = lead_voices(hb, [(50, 62), (55, 67), (59, 72)], mind=[song_, up]); [(hold(p, v, P3, 74, 1.02)) for p, v in zip((vc, va, v2), q)]; [hold(p, v, P3, 68, 1.02) for p, v in zip((low, low), q[:2])]; ringing(hp, moved(hb[:7], P3), 50, 82, (0, 1, 2, 3, 4, 5), 2, 72, 0, 1.6, 6)
    [cbs.note(st, ln, bass(c, 33), 76, 0.98) for st, ln, c in moved(hb, P3)]; [cb.note(st, ln, bass(c, 33), 70, 0.98) for st, ln, c in moved(hb, P3)]
    sing(hn, line('d4:8 c4:4 | b3:8 d4:4 | f4:8 eb4:4 | d4:8 f4:4 | a4:4 d5:4 e5:4 | f5:8 e5:4 | d5:4 bb4:4 g4:4 | e4:6 g4:6', 12), P3, 0, 84, 1.0, swell=0.6); sing(ob, line('r:12 | r:12 | r:12 | r:12 | a4:4 d5:4 e5:4 | f5:8 e5:4 | d5:8 r:4 | r:12', 12), P3, 0, 80, 1.0, swell=0.6)
    [p.hair(P3 + 6 * M, P4 - 0.5, -3, 3) for p in (v1, v1s, aah, low, v2, va, vc, cb, cbs, hn)]; [p.hair(P4 - 0.4, P4 - 0.1, 0, 0) for p in (v1, v1s, aah, low, v2, va, vc, cb, cbs, hn)]; roll(tim, P4 - 12, 12, 45, 38, 104); swell_cym(rl, P4 - 24, P4, 20, 104); gliss(hp, P4 - 6, 6, 57, 93, scale('d', 'major'), 84); hold(t1, [(P4 - M, 6, 69), (P4 - 6, 6, 69), (P4 - M, 6, 62), (P4 - 6, 6, 61)], 0, 74)
    # together
    T, hT = T1 + later(T2, 8 * M), H1_ + moved(H2_, 8 * M); deep = line('a4:4 d5:4 e5:4 | f#5:8 e5:4 | d5:4 g5:8 | e5:8 c#5:4 | a4:4 d5:4 e5:4 | f#5:8 a5:4 | g5:8 e5:4 | d5:12 | f#5:4 b5:4 a5:4 | g5:12 | e5:4 a5:4 g5:4 | f#5:8 d5:4 | b4:4 e5:8 | g5:8 b5:4 | a5:4 g5:4 c#5:4 | d5:12', 12); sing(v1, T, P4, 12, 98, 1.0, arc=8, swell=0.5); sing(fl, T, P4, 12, 86, 1.0, swell=0.3); sing(v2, deep, P4, 0, 92, 1.0, arc=8, swell=0.5); sing(cl, under_line(T, hT), P4, 0, 82, 1.0); sing(ob, deep, P4, 0, 80, 1.0); sing(t1, cut(deep, 8 * M, 16 * M), P5, 0, 88, 0.98, arc=8, swell=0.4)
    sing(aah, slow, P4, 0, 96, 1.03, arc=6, swell=0.4, gap=99); sing(hn, slow, P4, -12, 94, 1.0, arc=6, swell=0.4, gap=99); q = lead_voices(hT, [(45, 57), (52, 64), (57, 69)], mind=[T, slow, by(slow, -12)]); hold(low, q[1], P4, 82, 1.02); hold(low, q[2], P4, 80, 1.02); hold(tb, q[0], P4, 80, 0.98); hold(tb, q[1], P4, 76, 0.98); hold(bn, q[0], P4, 74, 0.98); [hold(p, v, P4, 74, 1.02) for p, v in zip((vcs, vas), q[1:])]
    for t, l, p in slow: tb_.note(P4 + t, l, p - 12, 86 if l == 12 else 76, 0.92, False)
    for st, ln, c in moved(hT, P4):
        r = bass(c, 33); f5 = 7 if (c[2] + 7 - c[0]) % 12 in c[1] else 8 if (c[2] + 8 - c[0]) % 12 in c[1] else 5; [(vc.note(st + t, l, r + 12 + x, 86, 0.95), cb.note(st + t, l, r + (x if r + x < 46 else 0), 84, 0.95)) for t, l, x in ([(0, 8, 0), (8, 4, f5)] if ln == 12 else [(0, ln, 0)])]; tu.note(st, ln - 0.5, r, 80, 0.98); tim.note(st, 4, 38 + (c[2] - 38) % 12, 84); (tim.note(st + 8, 3, 38 + (c[2] - 38) % 12, 62) if ln == 12 else None)
        u = tones(c, 55, 74); [va.note(st + i * 2, 2, u[(0, 1, 2, 3, 2, 1)[i % 6] % len(u)], 82 - (i % 2) * 8, 0.95) for i in range(ln // 2)]; ringing(hp, [(st, ln, c)], 50, 86, (0, 2, 3, 5, 6, 5) if ln == 12 else (0, 2, 4), 2, 80, 0, 1.6)
        ringing(pn, [(st, ln, c)], 57, 81, (0, 1, 2, 3, 4, 3), 2, 62, 0, 1.2)
    for x, v in ((P4, 98), (P5, 94), (P6, 86)): pl.note(x, 12, 57, v, 1.0); bell.note(x, 12, 50, 92 if x < P6 else 74); bell.note(x, 12, 62, 72 if x < P6 else 58)
    for x in (P5 - M, P6 - M): [(gk.note(x + 2 + t, l, p, 80, 1.6), ce.note(x + 2 + t, l, p - 12, 84, 1.6)) for t, l, p in ((0, 2, 105), (2, 2, 102), (4, 2, 103), (6, 2, 100), (8, 2, 98))]
    roll(tim, P5 - 6, 6, 38, 50, 96); swell_cym(rl, P5 - M, P5, 20, 88); sing(t1, line('r:12 | r:12 | d5:12 | c#5:12 | r:4 f#5:4 a5:4 | a5:12 | b5:6 a5:6 | f#5:12', 12), P4, 0, 80, 0.98, swell=0.5)
    # home: the last cadence of the orchestra, with one tear in it
    sing(v1, line('b6:8 a6:4 | bb6:8 g6:4 | f#6:12', 12), P6, 0, 84, 1.0, swell=0.4); sing(v1s, line('b5:8 a5:4 | bb5:8 g5:4 | f#5:12 | g5:12 | f#5:12', 12), P6, 0, 80, 1.03, swell=0.4); sing(aah, line('b5:8 a5:4 | bb5:8 g5:4 | f#5:12', 12), P6, 0, 84, 1.03, swell=0.4); sing(hn, line('d4:8 g4:4 | d4:8 e4:4 | d4:12', 12), P6, 0, 78, 1.0, swell=0.4)
    q = lead_voices(hc[:5], [(50, 58), (55, 64), (58, 69)], mind=[line('b5:8 a5:4 | bb5:8 g5:4 | f#5:12 | g5:12 | f#5:12', 12)]); [hold(p, v, P6, 70, 1.03) for p, v in zip((vcs, vas, v2s), q)]; hold(low, q[1][:3], P6, 72, 1.02); hold(low, q[2][:3], P6, 70, 1.02); [(cbs.note(P6 + b * M, 12, 38, 66 - b * 3, 1.03)) for b in range(5)]; ringing(hp, moved(hc[:2], P6), 50, 84, (0, 2, 3, 4, 5, 4), 2, 72, 0, 1.8); roll(tim, P6, 24, 38, 62, 34)
    tail = (v1s, v2s, vas, vcs, cbs); [p.hair(P6, P6 + 2 * M, 1, -2) for p in tail + (v1, aah, low, hn)]; [p.hair(P6 + 2 * M, P6 + 3 * M - 0.5, -2, -16) for p in (v1, aah, low, hn)]; [p.hair(P6 + 2 * M, P6 + 5 * M - 0.5, -3, -19) for p in tail]
    for t, l, p, v in ((2 * M, 8, 81, 78), (2 * M + 8, 4, 78, 68), (3 * M, 8, 79, 70), (3 * M + 8, 4, 76, 62), (4 * M, 20, 74, 62), (2 * M, 12, 50, 52), (2 * M + 4, 8, 57, 44), (3 * M, 12, 45, 50), (3 * M + 4, 8, 61, 44), (4 * M, 22, 38, 54), (4 * M + 4, 18, 57, 42), (4 * M + 8, 14, 66, 40)): pn.note(P6 + t, l, p, v, 1.1)
    pn.ride((0, 0), (15, -1), (16, -3), (31, -4), (32, -7), (47, -7), (49, -2), (50, 0), (54, 0)); s.shape = [(0, 0), (8, 0), (16, -0.3), (30, 0), (32, 0), (40, 0.5), (44, 0.6), (45, 1.4), (48, 1.2), (50, 0.5), (51, 1), (54, 0)]
    return s


WHITE = [0, 2, 4, 5, 7, 9, 11]
def nth(p): return 7 * (p // 12) + WHITE.index(p % 12)
def white(i): return 12 * (i // 7) + WHITE[i % 7]
def mirrored(notes, axis=72): return [(t, l, white(2 * nth(axis) - nth(p))) for t, l, p in notes]
def wide(q, n=2): return [(t * n, l * n, x) for t, l, x in q]
def spell(spec):
    out, t = [], 0
    for tok in spec.split(): c, l = tok.split(':'); out.append((t, int(l), prog(c, 12)[0][2])); t += int(l)
    return out
def running(notes, n, end):
    """White keys only: a line in running notes (2 or 4 to a beat). Every beat it touches the note of the slow line, and it knows by which steps one goes to the next."""
    four = {0: (0, 1, 0, -1), 1: (0, 2, 1, 0), 2: (0, -1, 0, 1), 3: (0, 2, 1, 2), 4: (0, 1, 2, 3), 5: (0, 2, 3, 4), 6: (0, 2, 4, 5), 7: (0, 2, 4, 6)}; two = {0: (0, -1), 1: (0, -1), 2: (0, 1), 3: (0, 1), 4: (0, 2), 5: (0, 2), 6: (0, 3), 7: (0, 4)}
    at = lambda t: next((nth(p) for a, l, p in notes if a <= t < a + l), None); out = []; last = nth(notes[-1][2])
    for t in range(0, end, 4):
        x = at(t); y = at(t + 4) if t + 4 < end else last
        if x is None: continue
        y = x if y is None else y; d = max(-7, min(7, y - x)); s = -1 if d < 0 or (d == 0 and (t // 4) % 2) else 1; out += [(t + i * 4 / n, 4 / n, white(x + s * o)) for i, o in enumerate((four if n == 4 else two)[abs(d)])]
    return out

@song
def boss_almond():
    # white keys only, from the first note to the last. The song of the game stands on its head: every step up is a step down. Then its reflection comes, which is the song itself, note against note, and the two agree everywhere - nobody planned that, it is in the tune.
    # Every phrase ends with the same two strokes, II, and with silence. First in giant's steps, then at a run; the rule stays
    s = Piece('boss_almond', 126, 64, '白い規則', seed=36, bar16=12, room=(4.0, 1.0)); M = 12; P1, P2, P3, P4, P5, P6, P7 = [x * M for x in (0, 10, 20, 30, 36, 42, 52)]
    ua, ub = line('e4:4 a4:4 b4:4 | c5:8 b4:4 | a4:4 d5:4 c5:4 | b4:8 g4:4', 12), line('e4:4 a4:4 b4:4 | c5:8 e5:4 | d5:4 c5:4 b4:4 | a4:12', 12); uc = line('g4:4 c5:4 d5:4 | e5:8 d5:4 | c5:4 f5:4 e5:4 | d5:8 b4:4 | e4:4 a4:4 b4:4 | c5:8 f5:4 | e5:4 d5:4 b4:4 | a4:12', 12); ud = line('a4:8 c5:8 b4:8', 24)
    a, b, c, d = [mirrored(x) for x in (ua, ub, uc, ud)]; ha, hb = spell('Am:8 G:4 F:8 G:4 Am:4 G:4 F:4 Em7:8 G7:4'), spell('Fmaj7:8 G:4 Am:8 Am/C:4 G:4 F:4 G/B:4 Am:12'); hc = spell('G7:4 C:4 G/B:4 Am:8 G:4 F:4 G7:4 Am:4 G:8 Em7:4 Am:8 G:4 F:8 G7:4 Am:4 G:4 Em7:4 Am:12'); hd = spell('Am:8 F:8 G:8'); E5, A5 = prog('E5', 12)[0][2], prog('A5', 12)[0][2]
    s.harm = wide(ha) + [(P1 + 96, 24, E5)] + moved(wide(hb), P2) + [(P2 + 96, 24, A5)] + moved(wide(hc[:9]), P3) + [(P3 + 96, 24, E5)] + moved(ha, P4) + [(P4 + 48, 24, E5)] + moved(hb, P5) + [(P5 + 48, 24, A5)] + moved(hc, P6) + [(P6 + 96, 24, E5)] + moved(wide(ha), P7) + moved(hd, P7 + 96) + [(P7 + 120, 24, A5)]
    sop, alt, ten = s.part('choir', CHOIR, -2.5, 54, 116, hall=0.4), s.part('choir, altos', CHOIR, -6, 78, 116, hall=0.4), s.part('choir, men', CHOIR, -7.5, 66, 116, hall=0.4); org, ped, flu = s.part('organ', PIPES, -6.5, 56, 104, hall=0.3), s.part('organ pedal', PIPES, -9.5, 64, 96, hall=0.15), s.part('soft organ', (8, 19), -13, 72, 110, hall=0.4)
    v1, v2, va, vc, cb = s.part('violins 1', VN1, -4, 38, 88, hall=0.2), s.part('violins 2', VN2, -7.5, 50, 84, hall=0.15), s.part('violas', VLA_, -7.5, 76, 82, hall=0.12), s.part('cellos', CELLO, -6.5, 86, 76, hall=0.1), s.part('basses', CBS, -7.5, 66, 64, hall=0.05); ce, ce2, hp = s.part('celesta', CELESTA, -7.5, 40, 100, hall=0.3), s.part('second celesta', CELESTA, -11, 88, 100, hall=0.3), s.part('harp', HARP, -12, 30, 96, hall=0.25)
    tim, bell, bd = s.part('timpani', TIMP, -8.5, 62, 84, hall=0.15), s.part('bell', CHURCH, -10, 64, 112, hall=0.45), s.part('big drum', ORCH, -12, 62, 84, kit=True); low = lambda ch, lo=33: lo + (ch[2] - lo) % 12

    def two(t, r, v, full=True):                                              # II
        for x in (t, t + 4):
            r1 = 28 + (r - 28) % 12; r1 += 12 if r1 < 33 else 0; ped.note(x, 2.6, r1, v, 0.95); [org.note(x, 2.6, r1 + k, v, 0.95) for k in (12, 19, 24, 31, 36)]; cb.note(x, 2.6, r1, v, 0.9); vc.note(x, 2.6, r1 + 12, v, 0.9); va.note(x, 2.6, r1 + 19, v, 0.9); v2.note(x, 2.6, r1 + 24, v, 0.9); v1.note(x, 2.6, r1 + 31, v, 0.9); ce.note(x, 3, r1 + 48, v, 1.0); ce2.note(x, 3, r1 + 43, v, 1.0)
            tim.note(x, 3, 38 + (r - 38) % 12, v); bell.note(x, 3, 52 + (r - 52) % 12, v - 8, 1.0); [(p.note(x, 2.6, r1 + k, v, 0.95)) for p, k in ((ten, 19), (alt, 24), (sop, 31))]; bd.note(x, 4, 36, v - 4) if full else None; [hp.note(x, 3, r1 + k, v, 1.0) for k in (12, 19, 24, 31, 36, 43)]
    # one voice, upside down; then its reflection
    A, UA, HA = wide(a), wide(ua), wide(ha); sing(sop, A, P1, 0, 72, 1.03, arc=7, swell=0.6, gap=99); sing(ce, A, P1, 12, 58, 1.0, arc=4, swell=0, gap=99); flu.note(0, 48, 45, 60, 1.0); flu.note(0, 48, 52, 58, 1.0); sing(alt, cut(UA, 48, 96), P1 + 48, 0, 74, 1.03, swell=0.6, gap=99); q = lead_voices(cut(HA, 48, 96), [(45, 57), (52, 64)], mind=[cut(A, 48, 96), cut(UA, 48, 96)]); [hold(flu, v, P1 + 48, 60, 1.0) for v in q]; [ped.note(P1 + 48 + st, ln, low(ch), 50, 1.0) for st, ln, ch in cut(HA, 48, 96)]
    two(P1 + 96, 4, 62, False)
    # four voices
    B, UB, HB = wide(b), wide(ub), wide(hb); sing(sop, B, P2, 0, 82, 1.03, arc=8, swell=0.6, gap=99); sing(v1, B, P2, 0, 66, 1.02, swell=0.6, gap=99); sing(ten, UB, P2, -12, 82, 1.03, swell=0.5, gap=99); sing(vc, UB, P2, -12, 72, 1.02, swell=0.6, gap=99); q = lead_voices(HB, [(55, 66), (60, 71)], mind=[B, by(UB, -12)]); hold(alt, q[1], P2, 74, 1.03); hold(va, q[0], P2, 64, 1.03); hold(v2, q[1], P2, 60, 1.03); [hold(flu, v, P2, 62, 1.0) for v in q]; sing(ce, B, P2, 12, 60, 1.6, arc=4, swell=0, gap=99)
    for st, ln, ch in moved(HB, P2): ped.note(st, ln, low(ch), 60, 1.0); cb.note(st, ln, low(ch), 66, 1.0)
    two(P2 + 96, 9, 76, False)
    # the song the right way up, in the light
    C, UC, HC = wide(cut(c, 0, 48)), wide(cut(uc, 0, 48)), wide(hc[:9]); sing(sop, UC, P3, 0, 92, 1.03, arc=9, swell=0.6, gap=99); sing(v1, UC, P3, 12, 82, 1.02, arc=9, swell=0.6, gap=99); sing(ten, C, P3, -12, 88, 1.03, swell=0.5, gap=99); sing(vc, C, P3, -12, 80, 1.02, swell=0.5, gap=99); q = lead_voices(HC, [(48, 60), (55, 67), (62, 74)], mind=[UC, by(C, -12)]); hold(alt, q[1], P3, 82, 1.03); [hold(p, v, P3, 74, 1.03) for p, v in zip((org, org, org), q)]; hold(va, q[1], P3, 74, 1.03); hold(v2, q[2], P3, 74, 1.03)
    for st, ln, ch in moved(HC, P3): ped.note(st, ln, low(ch, 28), 76, 1.0); cb.note(st, ln, low(ch, 28), 78, 1.0); ringing(hp, [(st, ln, ch)], 48, 84, (0, 1, 2, 3, 4, 5, 6, 7), 2 if ln == 8 else 2, 74, 0, 1.6)
    sing(ce, UC, P3, 24, 70, 1.6, arc=4, swell=0, gap=99); roll(tim, P3 + 72, 24, 40, 30, 90); two(P3 + 96, 4, 100)

    def drive(at, h, v, full):                                                # low strings in quavers, the drum with the harmony
        for st, ln, ch in moved(h, at):
            r = low(ch, 28); [(cb.note(st + i, 2, r, v + (6 if i == 0 else -4), 0.8), vc.note(st + i, 2, r + 12 + (12 if i % 4 == 2 and full else 0), v + (6 if i == 0 else -4), 0.8)) for i in range(0, ln, 2)]; ped.note(st, ln, r + (12 if r < 33 else 0), v - 14, 0.95); tim.note(st, 3, 38 + (ch[2] - 38) % 12, v - 4 if st % M == 0 else v - 16); (tim.note(st + ln - 2, 2, 38 + (ch[2] - 38) % 12, v - 26) if full else None)
    # at a run
    drive(P4, ha, 92, False); sing(v1, ua, P4, 12, 96, 0.96, swell=0.3); sing(alt, ua, P4, 0, 92, 0.98, swell=0.3); sing(sop, a, P4, 0, 92, 0.98, swell=0.3); [v2.note(P4 + t, l, p, 84 + (6 if t % 4 == 0 else 0), 0.85) for t, l, p in running(a, 2, 48)]; [va.note(P4 + t, l, p, 84 + (6 if t % 4 == 0 else 0), 0.85) for t, l, p in running(by(ua, -12), 2, 48)]; q = lead_voices(ha, [(48, 60), (55, 67)], mind=[a, ua]); [hold(org, v, P4, 74, 0.95) for v in q]; [ce.note(P4 + t, l, p + 12, 78, 1.0) for t, l, p in running(a, 2, 48)]; two(P4 + 48, 4, 104)
    drive(P5, hb, 94, True); sing(v1, b, P5, 12, 96, 0.96, swell=0.3); sing(sop, b, P5, 0, 96, 0.98, swell=0.3); sing(ten, ub, P5, -12, 94, 0.98, swell=0.3); [v2.note(P5 + t, l, p, 84 + (6 if t % 4 == 0 else 0), 0.85) for t, l, p in running(ub, 2, 48)]; [va.note(P5 + t, l, p, 84, 0.85) for t, l, p in running(by(b, -12), 2, 48)]; q = lead_voices(hb, [(48, 60), (55, 67)], mind=[b, ub]); hold(org, q[0], P5, 74, 0.95); hold(alt, q[1], P5, 82, 0.98)
    for t, l, p in running(b, 4, 48): ce.note(P5 + t, l, p + 12, 80 + (8 if t % 4 == 0 else 0), 1.0); org.note(P5 + t, l, p, 82 + (6 if t % 4 == 0 else 0), 0.9)
    two(P5 + 48, 9, 106)
    # the song runs up the stairs and its reflection runs down
    drive(P6, hc, 96, True); sing(v1, uc, P6, 12, 100, 0.96, swell=0.3); sing(sop, uc, P6, 0, 98, 0.98, swell=0.3); sing(ten, c, P6, -12, 96, 0.98, swell=0.3); q = lead_voices(hc, [(48, 60), (55, 67)], mind=[uc, by(c, -12)]); hold(alt, q[1], P6, 84, 0.98); hold(org, q[0], P6, 72, 0.95); [v2.note(P6 + t, l, p, 88 + (6 if t % 4 == 0 else 0), 0.85) for t, l, p in running(uc, 2, 96)]; [va.note(P6 + t, l, p, 86 + (6 if t % 4 == 0 else 0), 0.85) for t, l, p in running(by(c, -12), 2, 96)]
    for t, l, p in running(uc, 4, 96): ce.note(P6 + t, l, p + 12, 82 + (8 if t % 4 == 0 else 0), 1.0); org.note(P6 + t, l, p + 12, 80 + (6 if t % 4 == 0 else 0), 0.9)
    for t, l, p in running(c, 4, 96): ce2.note(P6 + t, l, p + 12, 80 + (8 if t % 4 == 0 else 0), 1.0); org.note(P6 + t, l, p - 12, 78 + (6 if t % 4 == 0 else 0), 0.9)
    two(P6 + 96, 4, 108)
    # everything at once: the giant's steps and the run
    G, UG, HG = A + later(d, 96), UA + later(ud, 96), HA + moved(hd, 96); drive(P7, HG, 98, True); sing(sop, G, P7, 0, 106, 1.02, arc=6, swell=0.4, gap=99); sing(alt, UG, P7, 0, 100, 1.02, arc=6, swell=0.4, gap=99); sing(ten, UG, P7, -12, 100, 1.02, arc=6, swell=0.4, gap=99); sing(v1, G, P7, 12, 100, 1.0, arc=6, swell=0.4, gap=99); q = lead_voices(HG, [(48, 60), (55, 67)], mind=[G, UG]); [hold(org, v, P7, 80, 0.98) for v in q]
    [v2.note(P7 + t, l, p, 92 + (6 if t % 4 == 0 else 0), 0.85) for t, l, p in running(G, 2, 120)]; [va.note(P7 + t, l, p, 90 + (6 if t % 4 == 0 else 0), 0.85) for t, l, p in running(by(UG, -12), 2, 120)]
    for t, l, p in running(G, 4, 120): ce.note(P7 + t, l, p + 12, 86 + (8 if t % 4 == 0 else 0), 1.0); org.note(P7 + t, l, p + 12, 86 + (6 if t % 4 == 0 else 0), 0.9)
    for t, l, p in running(UG, 4, 120): ce2.note(P7 + t, l, p + 24, 84 + (8 if t % 4 == 0 else 0), 1.0); org.note(P7 + t, l, p, 82 + (6 if t % 4 == 0 else 0), 0.9)
    [bell.note(P7 + st, max(8, ln), 52 + (ch[2] - 52) % 12, 74, 0.95) for st, ln, ch in HG]; [bd.note(P7 + k * M, 6, 36, 88, 1.0) for k in range(10)]; two(P7 + 120, 9, 112)
    s.shape = [(0, 2.5), (9, 2.5), (10, 1), (19, 1), (20, 0.4), (28, 0), (52, 0), (63, 0), (64, 2.5)]
    return s


@song
def class_():
    # a classroom in 2025, the last lesson, low sun. Somebody asks why, and why, and why, each time one step higher; the pizzicato nods. The notes on which her questions land are, one after the other, the song that will be written for all of this twenty years later.
    # In the middle the old piano nearly finds it. At the end it is there, for three bars, as itself, and the bell rings before it is finished
    s = Piece('class', 88, 36, '2025年の教室', seed=37, room=(2.0, 1.0)); M = 16; A, A2_, B, C, D = [x * M for x in (0, 8, 16, 24, 32)]
    ask = line('r:4 d5:2 b4:2 g5:6 r:2 | r:4 f#5:2 d5:2 a5:6 r:2 | r:4 g5:2 e5:2 b5:6 r:2 | r:2 a5:2 b5:2 a5:2 g5:4 e5:4 | r:4 e5:2 g5:2 c6:6 b5:2 | b5:6 a5:2 g5:4 d5:4 | a5:4 b5:2 a5:2 f#5:4 d5:4 | g5:8 r:8')
    ask2 = line('r:4 d5:2 b4:2 g5:6 r:2 | r:4 f#5:2 d5:2 a5:6 r:2 | r:4 b5:2 g5:2 d6:6 r:2 | r:2 c6:2 d6:2 c6:2 b5:4 g5:4 | r:4 e5:2 a5:2 c6:6 a5:2 | b5:6 a5:2 g5:4 e5:4 | a5:4 g5:2 e5:2 f#5:4 a5:4 | g5:8 r:8')
    nearly = line('b4:4 e5:4 d5:8 | c5:8 b4:8 | a4:4 d5:4 c5:8 | b4:8 g4:8 | e4:4 a4:4 b4:8 | c5:8 e5:8 | d5:4 c5:4 f#4:8 | g4:12 r:4'); found = line('d5:4 g5:4 a5:4 b5:4 | ~:4 a5:4 g5:4 c6:4 | b5:4 a5:8 f#5:4')
    ha, ha2 = prog('G | D/F# | Em7 | Bm7 Cmaj7 | Am7 | G/B | Am7 D7 | G'), prog('G | D/F# | G/B | C G/B | Am7 | Em7 | Am7 D7 | G'); hb = prog('Em7 | Cmaj7 | D7/F# | G | Am9 | C | D7sus4 D7 | Gadd9'); hd = [(0, 24, prog('G')[0][2]), (24, 12, prog('C')[0][2]), (36, 12, prog('D7')[0][2]), (48, 16, prog('D7')[0][2])]
    h = s.harm = ha + moved(ha2, A2_) + moved(hb, B) + moved(ha, C) + moved(hd, D)
    pn, up = s.part('piano', SOFTPF, -5, 52, 70, hall=0.2), s.part('piano, out of tune', PIANO, -11.5, 60, 70, hall=0.2, cents=8); cl, fl, ce, gk = s.part('clarinet', CLARINET, -3.5, 70, 84, hall=0.3), s.part('flute', FLUTE, -10, 44, 90, hall=0.35), s.part('celesta', CELESTA, -11, 92, 96, hall=0.4), s.part('glockenspiel', GLOCK, -19, 98, 100, hall=0.45)
    p1, p2, p3, p4 = s.part('violins, plucked', VN1P, -9.5, 38, 84, hall=0.25), s.part('violas, plucked', VLAP, -9.5, 76, 84, hall=0.2), s.part('cellos, plucked', VCP, -9, 84, 76, hall=0.15), s.part('bass, plucked', CBP, -7.5, 64, 64, hall=0.05); v1, v2, va, vc = s.part('violins 1', VN1S, -8, 40, 100, hall=0.3), s.part('violins 2', VN2S, -12, 50, 100, hall=0.25), s.part('violas', VLAS, -11, 74, 100, hall=0.25), s.part('cellos', VCSS, -10, 84, 96, hall=0.2); clk = s.part('clock on the wall', 0, -25, 100, 60, kit=True)
    key = lambda t, l, p, v, g=1.0: (pn.note(t, l, p, v, g), up.note(t, l, p, v, g)); root = lambda c, lo=36: lo + (c[2] - lo) % 12

    # her questions
    sing(cl, ask, A, 0, 80, 0.97, arc=8, swell=0.7); sing(cl, ask2, A2_, 0, 84, 0.97, arc=8, swell=0.7); sing(cl, ask, C, 0, 88, 0.97, arc=8, swell=0.7); sing(fl, ask, C, 12, 74, 0.97, arc=8, swell=0.4) if 0 else sing(fl, under_line(ask, ha), C, 12, 72, 0.97, swell=0.4)
    # the nods
    for at, nod in ((A, 'r:16 | b4:2 d5:2 r:12 | a4:2 d5:2 r:12 | b4:2 r:14 | e5:2 c5:2 r:12 | r:16 | r:16 | r:8 b4:2 d5:2 g5:4'), (A2_, 'g4:2 b4:2 r:12 | b4:2 d5:2 r:12 | a4:2 d5:2 r:12 | g5:2 r:14 | e5:2 c5:2 r:12 | r:16 | r:16 | r:8 d5:2 b4:2 g4:4'), (C, 'g4:2 b4:2 r:12 | b4:2 d5:2 r:12 | a4:2 d5:2 r:12 | b4:2 r:14 | e5:2 c5:2 r:12 | r:16 | r:16 | r:8 b4:2 d5:2 g5:4')):
        n = line(nod); [p1.note(at + t, l, p, 84 - (4 if t % 4 else 0), 0.9) for t, l, p in n]; [p2.note(at + t, l, p, 80, 0.9) for t, l, p in under_line(n, moved(h, -at) if at else h)]; [gk.note(at + t, l, p + 12, 60, 1.2) for t, l, p in n if t % 16 >= 8]
    # the piano at the side of the room: bass and chord, later in quavers
    for a, b, busy in ((A, A2_, 0), (A2_, B, 1), (C, D, 2)):
        for st, ln, c in [q for q in h if a <= q[0] < b]:
            r = root(c); f5 = r + 7 if (c[2] + 7 - c[0]) % 12 in c[1] else r + 8 if (c[2] + 8 - c[0]) % 12 in c[1] else r + 9; u = tones(c, 55, 67)[:3]
            key(st, 4, r, 62, 1.1); (key(st + 8, 4, f5 if f5 < 50 else f5 - 12, 54, 1.1) if ln > 8 else None); p4.note(st, 4, root(c, 33), 84, 1.0); (p4.note(st + 8, 4, root(c, 33) + 7 if f5 - r == 7 and root(c, 33) < 38 else root(c, 33) - 5 if f5 - r == 7 else root(c, 33), 72, 1.0) if ln > 8 else None)
            if busy < 2: [[key(st + t, 2, p, 50 - i * 2, 0.8) for i, p in enumerate(u[:2] if t % 8 == 4 else u[1:])] for t in range(4, ln, 8)]; [[key(st + t, 2, u[-1], 40, 0.8)] for t in range(6, ln, 8)] if busy else None
            else: ringing(pn, [(st, ln, c)], 55, 76, (0, 1, 2, 3, 4, 3, 2, 1), 2, 50, 0, 1.3); ringing(up, [(st, ln, c)], 55, 76, (0, 1, 2, 3, 4, 3, 2, 1), 2, 50, 0, 1.3)
            [p3.note(st + t, 2, tones(c, 48, 60)[k % 3 if len(tones(c, 48, 60)) > 2 else 0], 74, 0.9) for k, t in enumerate(range(4, ln, 8))] if busy else None
    # the sun on the desks: strings, hardly there
    q = lead_voices(ha, [(50, 60), (57, 67)], mind=[ask]); [(hold(p, v, A, 46, 1.03), p.hair(A, A + 0.5, -9, -9)) for p, v in zip((vc, va), q)]
    q = lead_voices(ha2, [(50, 60), (57, 67), (62, 74)], mind=[ask2]); [(hold(p, v, A2_, 58, 1.03), p.hair(A2_, A2_ + 6 * M, -10, 0), p.hair(A2_ + 6 * M, B, 0, -1)) for p, v in zip((vc, va, v2), q)]
    # nearly
    for t, l, p in nearly: key(B + t, l, p, 74 + (4 if t % 16 == 0 else 0), 1.08); key(B + t, l, p + 12, 58, 1.0) if t >= 4 * M else None
    for st, ln, c in moved(hb, B): r = root(c, 38); key(st, ln, r, 52, 1.0); ringing(pn, [(st, ln, c)], r + 6, r + 21, (0, 1, 2, 3, 2, 1, 2, 1) if ln == 16 else (0, 1, 2, 1), 2, 42, 0, 1.3, 5); p4.note(st, 8, root(c, 33), 74, 1.0)
    q = lead_voices(hb, [(50, 60), (57, 67), (62, 74)], mind=[nearly]); [hold(p, v, B, 66, 1.03) for p, v in zip((vc, va, v2), q)]; sing(v1, line('g5:16 | e5:8 g5:8 | f#5:8 a5:8 | b5:12 d6:4 | a5:16 | g5:8 c6:8 | a5:8 c6:8 | b5:16'), B, 0, 70, 1.03, swell=0.8)
    sing(cl, line('r:16 | r:8 e5:2 g5:2 b5:4 | r:16 | r:8 d5:2 b4:2 g5:4 | r:16 | r:8 g5:2 e5:2 c6:4 | r:16 | r:4 b4:2 d5:2 a5:4 r:4'), B, 0, 74, 0.97, swell=0.5); [ce.note(B + t, l, p, 60, 1.6) for t, l, p in line('r:16 | r:16 | r:12 a6:2 f#6:2 | g6:4 r:12 | r:16 | r:16 | r:12 a6:2 c7:2 | b6:4 r:12')]
    # once more, and the whole room listens
    sing(v1, line('d5:16 | f#5:8 a5:8 | b5:8 g5:8 | f#5:8 e5:8 | g5:8 c6:8 | b5:8 g5:8 | e5:8 f#5:8 | b5:16'), C, 0, 72, 1.03, swell=0.8); q = lead_voices(ha, [(50, 60), (57, 67), (62, 74)], mind=[ask]); [hold(p, v, C, 68, 1.03) for p, v in zip((vc, va, v2), q)]
    # there it is
    for t, l, p in found: key(D + t, l, p, 78, 1.1); key(D + t, l, p - 12, 60, 1.05); ce.note(D + t, l, p + 12, 72, 1.5); gk.note(D + t, l, p + 12, 52, 1.5)
    for st, ln, c in moved(hd, D): r = root(c, 38); key(st, ln, r, 54, 1.0); p4.note(st, 8, root(c, 33), 76, 1.0); ringing(pn, [(st, ln, c)], 50, 62, (0, 1, 2, 1), 2, 44, 0, 1.3, 5) if st < D + 48 else None
    q = lead_voices(hd, [(50, 60), (55, 67), (62, 72)], mind=[found]); [hold(p, v, D, 66, 1.03) for p, v in zip((vc, va, v2), q)]; sing(v1, line('b5:16 | b5:8 e5:8 | g5:4 f#5:12 | a5:16'), D, 0, 66, 1.03, swell=0.6); sing(cl, line('r:16 | r:16 | r:16 | r:4 a5:2 f#5:2 d6:6 r:2'), D, 0, 78, 0.97, swell=0.6); [p.hair(D + 3 * M, 36 * M, 0, -8) for p in (vc, va, v2, v1)]
    for t in range(0, 36 * M, 4): clk.note(t, 1, WOOD_HI if t % 8 == 0 else WOOD_LO, 52 if t % 16 == 0 else 44, 1.0, False)
    s.shape = [(0, 2), (7, 1.8), (9, 1), (16, 0), (24, 0), (31, 0), (33, 0.5), (35, 1.5), (36, 2)]
    return s
class_.__name__ = 'class'



# ------------------------------------------------------------------------------------------------ how loud each one is in the game (rms, dB): fights -15.5, places -19 … -21
LOUD2 = dict(newyork=-19, board=-19.5, boss3=-15.5, menlo=-19, pages=-20.5, boss4=-15.5, view=-21, boss5=-15.5, frisco=-20.5, voice=-19.5, boss6=-15.5, zero=-22.5, boss_mack=-15.5, boss_kinton=-15.5, dawn=-17.5, boss_almond=-16.2, **{'class': -19})

def make2(fn, mdir, out):
    s = fn(); x, _ = mix(s, mdir); y, g, red = master(x, LOUD2.get(s.name, -19)); mp3 = os.path.join(out, s.name + '.mp3'); Rd.save_mp3(y, mp3, 104)
    return s.name, {'loop': round(s.n / R, 6), 'len': round(s.n / R, 3), 'once': False}, f'{s.name:12s} {s.bpm:3d} bpm {s.n / R:6.2f} s  {lufs(y):5.1f} LUFS  rms {20 * math.log10(math.sqrt((y ** 2).mean())):5.1f}  peak {20 * math.log10(np.abs(y).max()):5.1f}  pressed {red:3.1f} dB  {os.path.getsize(mp3) // 1024} KB'

def enter(meta, out):
    js = os.path.join(os.path.abspath(out), '..', 'src', 'music.js')
    if not os.path.exists(js) or not meta: return
    t = open(js).read(); all_ = json.loads(t[t.index('G.MUSIC = ') + 10:t.index('; })(')]); all_.update(meta); open(js, 'w').write('// Made by tools/music/songs.py and songs2.py: how long each recording loops, or lasts\n(function (G) { G.MUSIC = ' + json.dumps(all_, separators=(',', ':')) + '; })(globalThis.G = globalThis.G || {});\n')

if __name__ == '__main__':
    if sys.argv[1] == 'entries': enter({s.name: {'loop': round(s.n / R, 6), 'len': round(s.n / R, 3), 'once': False} for s in (f() for f in SONGS2) if os.path.exists(os.path.join(sys.argv[2], s.name + '.mp3'))}, sys.argv[2]); sys.exit()
    mdir, out = sys.argv[1], sys.argv[2]; os.makedirs(mdir, exist_ok=True); os.makedirs(out, exist_ok=True)
    for f in [f for f in SONGS2 if not sys.argv[3:] or f.__name__ in sys.argv[3:]]: name, m, text = make2(f, mdir, out); enter({name: m}, out); print(text, flush=True)
