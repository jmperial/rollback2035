#!/usr/bin/env python3
"""Writing music as MIDI: notes, harmony, and the ways instruments play them. (The tunes are in songs.py.)"""
import json, os, random, re, sys
import mido

TPB = 480                  # ticks per beat
Q16 = TPB // 4             # ticks per 16th note
NOTE = {'c': 0, 'c#': 1, 'd': 2, 'd#': 3, 'e': 4, 'f': 5, 'f#': 6, 'g': 7, 'g#': 8, 'a': 9, 'a#': 10, 'b': 11}

# General MIDI programs (0-based)
VIOLIN, VIOLA, CELLO, BASS, TREM, PIZZ, HARP, TIMP, STRINGS, SLOW_STR = 40, 41, 42, 43, 44, 45, 46, 47, 48, 49
CHOIR, OOHS, HIT, TRUMPET, TROMBONE, TUBA, HORN, BRASS = 52, 53, 55, 56, 57, 58, 60, 61
OBOE, BASSOON, CLARINET, PICCOLO, FLUTE, SHAKUHACHI = 68, 70, 71, 72, 73, 77
SHAMISEN, KOTO, TAIKO, CELESTA, GLOCK, BELLS = 106, 107, 116, 8, 9, 14
# the percussion kit (channel 10)
CRASH, RIDE, TAMB, TRIANGLE, WOOD_HI, WOOD_LO, SUS_CYM = 49, 51, 54, 81, 76, 77, 57


def pitch(n):
    m = re.fullmatch(r'([a-g]#?)(-?\d)', n)
    return 12 * (int(m.group(2)) + 1) + NOTE[m.group(1)]


def parse(s):
    """Tracker notation 'e5:4 r:2 ...' (lengths in 16ths) -> ([(start, length, midi pitch)], total length)."""
    t, out = 0, []
    for tok in s.split():
        n, l = tok.split(':')
        l = int(l)
        if n not in ('r', 'x'):
            out.append((t, l, pitch(n)))
        t += l
    return out, t


QUALITY = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'maj7': (0, 4, 7, 11),
           'sus4': (0, 5, 7), 'sus2': (0, 2, 7), 'dim': (0, 3, 6), 'add9': (0, 4, 7, 14), 'm9': (0, 3, 7, 14), '5': (0, 7)}


def chord(sym):
    """'F#m7' -> (root pitch class, intervals). A slash gives another bass: 'C/G'."""
    bass = None
    if '/' in sym:
        sym, b = sym.split('/')
        bass = NOTE[b.lower()]
    m = re.fullmatch(r'([A-G]#?)(.*)', sym)
    root = NOTE[m.group(1).lower()]
    return root, QUALITY[m.group(2)], (root if bass is None else bass)


def progression(spec, bar16=16):
    """'Am | F E | ...' -> [(start16, length16, chord)] (the chords of a bar share it equally)."""
    out = []
    for i, bar in enumerate(spec.split('|')):
        syms = bar.split()
        n = len(syms)
        for j, s in enumerate(syms):
            out.append((i * bar16 + j * bar16 // n, bar16 // n, chord(s)))
    return out


def chord_at(prog, t):
    for st, ln, ch in prog:
        if st <= t < st + ln:
            return ch
    return prog[-1][2]


def tones(ch, lo, hi):
    """All the pitches of a chord between lo and hi."""
    root, iv, _ = ch
    pcs = {(root + i) % 12 for i in iv}
    return [p for p in range(lo, hi + 1) if p % 12 in pcs]


class Part:
    def __init__(self, song, name, program, vol=100, pan=64, reverb=70, chorus=0, drums=False, cents=0):
        self.song, self.name, self.program, self.vol, self.pan, self.reverb, self.chorus, self.drums, self.cents = song, name, program, vol, pan, reverb, chorus, drums, cents   # (cents: a little out of tune; drums: the program is the kit)
        self.notes = []   # (tick, length in ticks, pitch, velocity)
        self.cc = []      # (tick, controller, value)

    def note(self, t16, l16, p, v, legato=0.96, human=True):
        """A note at t16 (16ths), l16 long; strings and winds are held almost to the next note, plucks less."""
        r = self.song.rng
        if not 0 <= p <= 127:
            return
        tick = int(t16 * Q16) + (r.randint(-6, 6) if human and t16 > 0 else 0)
        ln = max(20, int(l16 * Q16 * legato))
        vel = max(1, min(127, int(v + (r.randint(-6, 6) if human else 0))))
        self.notes.append((max(0, tick), ln, p, vel))

    def expr(self, t16, value):
        self.cc.append((int(t16 * Q16), 11, int(value)))

    def swell(self, t0, t1, a, b, steps=12):
        for i in range(steps + 1):
            self.expr(t0 + (t1 - t0) * i / steps, a + (b - a) * i / steps)


class Song:
    def __init__(self, name, bpm, bars, title, once=False, seed=1, bar16=16):
        self.bar16 = bar16
        self.name, self.bpm, self.bars, self.title, self.once = name, bpm, bars, title, once
        self.parts, self.rng = [], random.Random(seed)

    def part(self, *a, **k):
        p = Part(self, *a, **k)
        self.parts.append(p)
        return p

    @property
    def len16(self):
        return self.bars * self.bar16

    def write(self, path, times):
        """The loop `times` over (a looping song) — or once and two bars of silence for the tail."""
        mf = mido.MidiFile(type=1, ticks_per_beat=TPB)
        meta = mido.MidiTrack()
        mf.tracks.append(meta)
        meta.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(self.bpm), time=0))
        meta.append(mido.MetaMessage('time_signature', numerator=4, denominator=4, time=0))
        total = self.len16 * Q16 * times + (2 * 16 * Q16 if self.once else 0)
        meta.append(mido.MetaMessage('end_of_track', time=total))
        ch_iter = iter([c for c in range(16) if c != 9])
        for p in self.parts:
            ch = 9 if p.drums else next(ch_iter)
            tr = mido.MidiTrack()
            mf.tracks.append(tr)
            ev = [(0, 0, mido.Message('program_change', channel=ch, program=p.program, time=0)), (0, 1, mido.Message('pitchwheel', channel=ch, pitch=int(p.cents * 40.96), time=0))]
            for c, v in ((7, p.vol), (10, p.pan), (91, p.reverb), (93, p.chorus), (11, 100)):
                ev.append((0, 1, mido.Message('control_change', channel=ch, control=c, value=v, time=0)))
            for k in range(times):
                off = k * self.len16 * Q16
                for t, c, v in p.cc:
                    ev.append((off + t, 2, mido.Message('control_change', channel=ch, control=c, value=max(0, min(127, v)), time=0)))
                for t, ln, pt, vel in p.notes:
                    ev.append((off + t, 4, mido.Message('note_on', channel=ch, note=pt, velocity=vel, time=0)))
                    ev.append((off + t + ln, 3, mido.Message('note_off', channel=ch, note=pt, velocity=0, time=0)))
            ev.sort(key=lambda e: (e[0], e[1]))
            now = 0
            for t, _, m in ev:
                tr.append(m.copy(time=t - now))
                now = t
            tr.append(mido.MetaMessage('end_of_track', time=max(0, total - now)))
        mf.save(path)


# =====================================================================
# the ways of playing
# =====================================================================
def melody(part, notes, at=0, shift=0, vel=88, legato=0.96, accent=None):
    for t, l, p in notes:
        v = vel + (accent(t) if accent else 0)
        part.note(at + t, l, p + shift, v, legato)


def under(part, notes, prog, at=0, vel=70, legato=0.96, shift=0, lo=3, hi=9):
    """A line under the melody: for each note, the chord tone a third to a sixth below it (always in the harmony)."""
    for t, l, p in notes:
        ch = chord_at(prog, t)
        cand = [q for q in tones(ch, p - hi, p - lo)]
        if not cand:
            continue
        q = min(cand, key=lambda q: abs((p - q) - 4))
        part.note(at + t, l, q + shift, vel, legato)


def pad(part, prog, lo, hi, vel=60, at=0, voices=3, rhythm=None, legato=1.0):
    """Held chords, voiced close inside [lo, hi], each moving as little as it can from the one before."""
    prev = None
    for st, ln, ch in prog:
        pool = tones(ch, lo, hi)
        best = None
        for i in range(len(pool) - voices + 1):
            v = pool[i:i + voices]
            if v[-1] - v[0] > 12:
                continue
            cost = sum(abs(a - b) for a, b in zip(v, prev)) if prev else abs(sum(v) / voices - (lo + hi) / 2)
            if best is None or cost < best[0]:
                best = (cost, v)
        if not best:
            continue
        prev = best[1]
        hits = rhythm(st, ln) if rhythm else [(st, ln)]
        for t, l in hits:
            for p in best[1]:
                part.note(at + t, l, p, vel, legato)


def bassline(part, prog, octave_lo, vel=84, at=0, pattern='whole', legato=0.95):
    """Roots (and fifths) of the harmony: 'whole', 'half' (root, fifth), 'quarter', 'eighth' (repeated root),
    'octaves' (root, root an octave up, as 8ths), 'pizz' (root on the beat, fifth on 3)."""
    for st, ln, ch in prog:
        root = ch[2]
        r = octave_lo + ((root - octave_lo) % 12)
        f = r + 7
        if pattern == 'whole':
            part.note(at + st, ln, r, vel, legato)
        elif pattern == 'half':
            h = ln // 2
            part.note(at + st, h, r, vel, legato)
            part.note(at + st + h, ln - h, f if f < octave_lo + 14 else f - 12, vel - 6, legato)
        elif pattern == 'quarter':
            for k in range(0, ln, 4):
                part.note(at + st + k, 4, r if (k // 4) % 2 == 0 else (f if f < octave_lo + 14 else f - 12), vel - (0 if k % 8 == 0 else 8), legato)
        elif pattern == 'eighth':
            for k in range(0, ln, 2):
                part.note(at + st + k, 2, r, vel - (0 if k % 4 == 0 else 10), 0.7)
        elif pattern == 'octaves':
            for k in range(0, ln, 2):
                part.note(at + st + k, 2, r + (12 if (k // 2) % 2 else 0), vel - (0 if k % 4 == 0 else 8), 0.62)


def arp(part, prog, lo, hi, step=2, order=(0, 1, 2, 1), vel=64, at=0, legato=1.6, start_at=0):
    """Broken chords (harp, koto): the chord's tones in [lo, hi] taken in `order`, one every `step` 16ths."""
    for st, ln, ch in prog:
        pool = tones(ch, lo, hi)[:4]
        if len(pool) < 3:
            continue
        k = 0
        for t in range(st + start_at, st + ln, step):
            p = pool[order[k % len(order)] % len(pool)]
            part.note(at + t, step, p, vel - (0 if (t - st) % 8 == 0 else 8), legato)
            k += 1


def gliss(part, t, length, lo, hi, scale_pcs, vel=60, up=True):
    """A harp glissando over the notes of a scale."""
    ps = [p for p in range(lo, hi + 1) if p % 12 in scale_pcs]
    if not up:
        ps = ps[::-1]
    for i, p in enumerate(ps):
        part.note(t + length * i / len(ps), 2, p, vel - 10 + 20 * i / len(ps), 1.0, human=False)


def roll(part, t, length, p, v0, v1, rate=0.5):
    """A drum roll (timpani, taiko, cymbal): quick strokes growing from v0 to v1."""
    n = max(2, int(length / rate))
    for i in range(n):
        part.note(t + i * rate, rate, p, v0 + (v1 - v0) * i / (n - 1), 1.0, human=False)


def beats(part, bars, pattern, p, vel=90, at=0, every=1, soft=24):
    """A rhythm written as 'X.x.' per 16th (X loud, x soft), over every `every`-th bar."""
    step = 16 / len(pattern)
    for b in range(0, bars, every):
        for i, c in enumerate(pattern):
            if c in 'Xx':
                part.note(at + b * 16 + i * step, step, p, vel if c == 'X' else vel - soft, 1.0)


def scale(key, mode):
    root = NOTE[key]
    steps = {'major': (0, 2, 4, 5, 7, 9, 11), 'minor': (0, 2, 3, 5, 7, 8, 10), 'harm': (0, 2, 3, 5, 7, 8, 11),
             'yo': (0, 2, 5, 7, 9), 'phrygian': (0, 1, 3, 5, 7, 8, 10)}[mode]
    return {(root + s) % 12 for s in steps}


