#!/usr/bin/env python3
"""The music of ロールバック2035. One tune runs through all of it: a waltz for a clock. In 2035 it is heard backwards;
in London it has become somebody else's street music; in the fights it is in four; for Ada it is in the major.
The engine's music doubles its pulse every four bars, as the engine doubles its strength.
Usage: python3 songs.py <mididir> <outdir>   (writes the MIDI, plays it through FluidSynth, cuts the loops, writes the MP3s and ../../src/music.js)"""
import json, os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from score import *
import render as Rd

ACCORDION, MUSICBOX, PIANO, VIBES, ORGAN, DIST, SLAP, WHISTLE, WARM, TUBULAR, SAX, BANJO = 21, 10, 0, 11, 18, 29, 36, 78, 89, 14, 66, 105
KICK, SNARE, HAT, OPEN, SIDE, TOM1, TOM2, TOM3, CLAP, COWBELL, CLAVES, ANVIL = 36, 38, 42, 46, 37, 41, 45, 48, 39, 56, 75, 80
SONGS = []
def song(fn): SONGS.append(fn); return fn

# the tune: sixteen bars of three
A1 = 'a4:4 d5:4 e5:4 f5:8 e5:4 d5:4 g5:4 f5:4 e5:8 c#5:4 a4:4 d5:4 e5:4 f5:8 a5:4 g5:4 f5:4 e5:4 d5:12'
A2 = 'c5:4 f5:4 g5:4 a5:8 g5:4 f5:4 a#5:4 a5:4 g5:8 e5:4 a4:4 d5:4 e5:4 f5:8 a#5:4 a5:4 g5:4 e5:4 d5:12'
H1, H2 = 'Dm | Dm | Gm | A7 | Dm | A#maj7 | Gm A7 | Dm', 'F | F | A# | C7 | Dm | Gm | A7 | Dm'
QUALITY['maj7'] = (0, 4, 7, 11)
TUNE, NT = parse(A1 + ' ' + A2); HARM = progression(H1 + ' | ' + H2, 12)
back = lambda notes, n: sorted((n - t - l, l, p) for t, l, p in notes)          # the same, from the last note to the first

def ticktock(part, n16, step=4, hi=WOOD_HI, lo=WOOD_LO, v=54, at=0, soft=10):
    for i, t in enumerate(range(0, n16, step)): part.note(at + t, step, hi if i % 2 == 0 else lo, v - (0 if i % 2 == 0 else soft), 1.0, human=False)
def oompah(low, high, prog, lo, a, b, v=84, at=0):
    for st, ln, ch in prog:
        r = lo + ((ch[2] - lo) % 12)
        for k in range(0, ln, 12):
            fifth = r + 7 if r + 7 < lo + 13 else r - 5
            low.note(at + st + k, 4, r if (st + k) // 12 % 2 == 0 else fifth, v, 0.8)
            for q in (4, 8):
                if k + q < ln:
                    for p in tones(chord_at(prog, st + k + q), a, b)[:3]: high.note(at + st + k + q, 4, p, v - 24 - (q == 8) * 5, 0.42)
def kitbar(kit, bars, lines, at=0, vel=1.0, bar16=16):
    for b in range(bars):
        for p, pat, v in lines:
            st = bar16 / len(pat)
            for i, c in enumerate(pat):
                if c in 'Xx': kit.note(at + b * bar16 + i * st, st, p, (v if c == 'X' else v * 0.62) * vel, 1.0)


@song
def title():
    s = Song('title', 126, 32, 'ロールバック', seed=1, bar16=12)
    box, cel = s.part('music box', MUSICBOX, 116, 60, 90), s.part('celesta', CELESTA, 84, 84, 100)
    tick = s.part('clock', 0, 84, 64, 50, drums=True); piz = s.part('pizzicato', PIZZ, 100, 46, 70); tuba = s.part('tuba', TUBA, 84, 60, 70)
    vln, vla = s.part('violins', STRINGS, 100, 44, 90), s.part('strings', SLOW_STR, 80, 74, 96); acc = s.part('accordion', ACCORDION, 74, 86, 70); horn = s.part('horns', HORN, 80, 90, 96); timp = s.part('timpani', TIMP, 90, 64, 90); fl = s.part('flute', FLUTE, 76, 80, 90)
    ticktock(tick, 2 * NT, 4)
    melody(box, TUNE, 0, 12, 92, 1.4); arp(cel, HARM, 72, 90, 4, (0, 1, 2), 46); bassline(piz, HARM, 38, 74, 0, 'whole', 0.4)
    melody(vln, TUNE, NT, 0, 90, 1.0); melody(fl, TUNE, NT, 12, 64, 1.0); under(acc, TUNE, HARM, NT, 66); oompah(tuba, piz, HARM, 36, 57, 74, 84, NT); pad(vla, HARM, 50, 68, 58, NT); pad(horn, HARM, 48, 64, 46, NT)
    vln.swell(0, NT, 80, 80); vln.swell(NT, NT + 96, 78, 108); vln.swell(NT + 96, 2 * NT, 108, 92); roll(timp, NT - 12, 12, 38, 24, 84); timp.note(NT, 6, 38, 92); roll(timp, NT + 84, 12, 41, 30, 80); melody(box, TUNE[-1:], NT, 12, 70); timp.note(2 * NT - 12, 6, 38, 70)
    return s


@song
def tokyo():
    # 2035: the tune from its end to its beginning, slowly, and somebody singing the city to sleep
    s = Song('tokyo', 76, 32, '2035年', seed=2, bar16=12); tune, harm = back(TUNE, NT), sorted((NT - st - ln, ln, ch) for st, ln, ch in HARM)
    vib, box = s.part('vibraphone', VIBES, 96, 70, 118), s.part('music box', MUSICBOX, 76, 48, 120); ooh = s.part('voices', OOHS, 78, 64, 120); warm = s.part('air', WARM, 70, 64, 110); low = s.part('low strings', SLOW_STR, 80, 58, 110); cb = s.part('basses', BASS, 84, 60, 90); tick = s.part('clock', 0, 50, 78, 80, drums=True); trem = s.part('tremolo', TREM, 58, 40, 110)
    melody(vib, tune, 0, 0, 72, 1.7); melody(box, tune, NT, 12, 58, 1.8); melody(ooh, tune, NT, 0, 56, 1.0); under(vib, tune, harm, NT, 48, 1.5)
    hollow = [(st, ln, (ch[0], (0, 7), ch[2])) for st, ln, ch in harm]          # (no thirds: neither glad nor sad)
    for at in (0, NT): pad(warm, hollow, 46, 70, 46, at); bassline(cb, harm, 33, 58, at, 'whole', 1.0)
    pad(low, harm, 45, 62, 50, NT); pad(trem, hollow, 58, 82, 32, NT)
    for i in range(0, 2 * NT, 24): tick.note(i, 2, WOOD_LO, 40, human=False)
    return s


@song
def london():
    s = Song('london', 168, 64, 'ガス灯のワルツ', seed=3, bar16=12)
    a, n1 = parse('d5:4 b4:4 d5:4 g5:8 f#5:4 e5:4 b4:4 e5:4 g5:8 e5:4 c5:4 e5:4 a5:4 f#5:8 d5:4 b4:4 c5:4 c#5:4 d5:12 d5:4 b4:4 d5:4 g5:8 b5:4 a5:4 g5:4 e5:4 g5:4 d#5:4 c5:4 d5:4 g5:4 b5:4 a5:4 f#5:4 d5:4 g5:4 d5:4 b4:4 g4:12')
    ha = progression('G | G | Em | Em | Am | D7 | G | D7 | G | G | C | Cm | G | D7 | G | G', 12)
    b, n2 = parse('b4:4 e5:4 f#5:4 g5:8 f#5:4 d#5:4 f#5:4 a5:4 b5:12 c6:4 b5:4 a5:4 g5:8 d5:4 e5:4 c5:4 a4:4 b4:12 b4:4 e5:4 f#5:4 g5:8 b5:4 c6:4 a5:4 e5:4 f#5:8 a5:4 b5:4 g5:4 d5:4 e5:4 f#5:4 a5:4 g5:12 r:12')
    hb = progression('Em | Em | B7 | B7 | C | G | Am | B7 | Em | Em | Am | D7 | G | Am D7 | G | D7', 12)
    acc, cla = s.part('accordion', ACCORDION, 96, 50, 64), s.part('clarinet', CLARINET, 96, 80, 76); tuba, piz = s.part('tuba', TUBA, 92, 60, 60), s.part('pizzicato', PIZZ, 104, 44, 66); glo = s.part('glockenspiel', GLOCK, 66, 88, 90); vln = s.part('violins', STRINGS, 88, 46, 84); bsn = s.part('bassoon', BASSOON, 80, 74, 70); tick = s.part('clock', 0, 60, 64, 50, drums=True); fl = s.part('piccolo', PICCOLO, 62, 84, 84)
    t = 0
    for rnd in (0, 1):
        for mel, h, n in ((a, ha, n1), (b, hb, n2)):
            oompah(tuba, piz, h, 36, 55, 72, 84, t)
            if mel is a: melody(acc, mel, t, 0, 88, 0.92); under(cla, mel, h, t, 60 if rnd else 48)
            else: melody(cla, mel, t, 0, 90, 0.96); pad(acc, h, 55, 72, 44, t)
            if rnd: melody(vln, mel, t, 0, 72, 1.0); melody(glo, [m for m in mel if m[0] % 12 == 0], t, 12, 56); melody(fl, mel, t, 12, 46, 0.9)
            for st, ln, ch in h[1::2]: bsn.note(t + st + 8, 4, tones(ch, 48, 62)[-1], 56, 0.6)
            for i in range(0, n, 12): tick.note(t + i, 2, TRIANGLE, 34 if i % 48 else 56, human=False); tick.note(t + i + 4, 2, WOOD_HI, 34, human=False); tick.note(t + i + 8, 2, WOOD_LO, 28, human=False)
            t += n
    return s


@song
def works():
    # inside the works: many clocks that do not agree, and something breathing below them
    s = Song('works', 80, 24, '機械工房', seed=4)
    h = progression('Em | Em | C | Em | Am | F | Em | B | Em | Em | C | A#5 | Am | F | B | Em | Em | G | C | Am | F | Dm | B | Em')
    tick = s.part('clocks', 0, 88, 64, 70, drums=True); low, cb = s.part('low strings', SLOW_STR, 88, 56, 110), s.part('basses', BASS, 92, 60, 90); bell = s.part('bells', TUBULAR, 62, 84, 118); trem = s.part('tremolo', TREM, 66, 40, 110); bsn = s.part('bassoon', BASSOON, 92, 74, 90); cel = s.part('celesta', CELESTA, 78, 90, 110); mus = s.part('music box', MUSICBOX, 60, 34, 118)
    n = 24 * 16
    for t in range(0, n, 4): tick.note(t, 2, WOOD_HI if t % 8 == 0 else WOOD_LO, 50, human=False)
    for t in range(0, n, 3): tick.note(t, 1, CLAVES, 16 + (t % 9 == 0) * 10, human=False)
    for t in range(0, n, 32): tick.note(t + 28, 2, ANVIL, 34, human=False); bell.note(t, 16, 40 + (chord_at(h, t)[2] - 40) % 12 + (12 if t % 64 else 0), 54, 1.0)
    pad(low, h, 40, 59, 58); bassline(cb, h, 28, 66, pattern='whole', legato=1.0); pad(trem, h, 64, 79, 34)
    mel, _ = parse('r:32 e3:6 g3:2 e3:8 b3:12 g3:4 a3:8 c4:8 a3:16 g3:8 b3:8 f#3:8 d#3:8 e3:16 r:16 e3:6 g3:2 c4:8 a#3:12 f3:4 a3:8 e3:8 a3:8 c4:8 b3:8 d#3:8 e3:16'); melody(bsn, mel, 0, 0, 74)
    melody(cel, [m for m in back(TUNE, NT)][:16], 16 * 16, 2, 50, 1.6); melody(mus, [m for m in back(TUNE, NT)][:8], 16 * 22 - 96, 14, 40, 1.8)
    return s


@song
def battle():
    s = Song('battle', 154, 32, 'めざまし', seed=5)
    a, n = parse('a4:4 d5:2 e5:2 f5:4 e5:4 d5:2 e5:2 f5:2 g5:2 a5:8 g5:4 d5:2 g5:2 a#5:4 a5:4 g5:2 f5:2 e5:2 c#5:2 e5:8 a4:4 d5:2 e5:2 f5:4 a5:4 a#5:4 a5:2 g5:2 f5:4 d5:4 g5:4 a#5:4 a5:4 g5:2 e5:2 d5:12 r:4 c5:4 f5:2 g5:2 a5:4 g5:4 e5:2 g5:2 c6:4 a#5:4 g5:4 a5:4 f5:2 d5:2 f5:4 a5:4 a#5:6 a5:2 g5:4 f5:4 g5:4 a#5:4 d6:8 c#6:4 a5:4 e5:4 g5:4 f5:4 d5:4 g5:4 e5:4 d5:12 r:4')
    h = progression('Dm | Dm | Gm | A7 | Dm | A# | Gm A7 | Dm | F | C7 | Dm | A# | Gm | A7 | A# C | Dm')
    piz = s.part('pizzicato', PIZZ, 112, 44, 60); str_, cel = s.part('violins', STRINGS, 100, 50, 70), s.part('cellos', CELLO, 104, 66, 66); tpt, tbn, horn = s.part('trumpets', TRUMPET, 88, 80, 76), s.part('trombones', TROMBONE, 88, 88, 76), s.part('horns', HORN, 84, 92, 84); acc = s.part('accordion', ACCORDION, 84, 40, 56); xyl = s.part('xylophone', 13, 88, 86, 60); timp = s.part('timpani', TIMP, 96, 64, 76); kit = s.part('drums', 0, 96, 64, 44, drums=True); bass = s.part('basses', BASS, 108, 60, 50)
    for r, at in ((0, 0), (1, n)):
        bassline(bass, h, 28, 96, at, 'octaves'); bassline(cel, h, 40, 84, at, 'eighth')
        for st, ln, ch in h:
            for k in range(0, ln, 4):
                for p in tones(ch, 57, 72)[:3]: piz.note(at + st + k + 2, 2, p, 74, 0.5)
        if r == 0: melody(acc, a, at, 0, 92, 0.86); melody(xyl, a, at, 12, 66, 0.6); pad(horn, h, 50, 65, 50, at)
        else: melody(tpt, a, at, 0, 86, 0.86); melody(str_, a, at, 12, 82, 0.98); under(tbn, a, h, at, 72, 0.86, -12); under(acc, a, h, at, 60); pad(horn, h, 50, 65, 60, at)
        kitbar(kit, 16, [(WOOD_HI, 'X...X...X...X...', 66), (WOOD_LO, '..X...X...X...X.', 54), (KICK, 'X.....x.X.......' if r == 0 else 'X..x..x.X..x....', 92), (SNARE, '....X.......X..x', 74 if r == 0 else 92), (HAT, 'x.x.x.x.x.x.x.x.', 40)], at)
        roll(kit, at + n - 8, 8, SNARE, 40, 100); timp.note(at, 4, 38, 104); timp.note(at + 64, 4, 38, 90); timp.note(at + 128, 4, 41, 96); roll(timp, at + 208, 16, 45, 36, 84)
    kit.note(0, 8, CRASH, 90); kit.note(n, 8, CRASH, 104); kit.note(n + 128, 8, CRASH, 84)
    return s


@song
def boss():
    # the pulse doubles every four bars: 4, 8, 16 to the bar, then everything
    s = Song('boss', 132, 32, '毎ターン2倍', seed=6)
    a, n = parse('c4:8 d#4:8 g4:12 f#4:4 g#4:8 g4:4 d#4:4 d4:12 r:4 c5:4 d#5:4 g5:8 f#5:4 g5:4 g#5:8 c6:8 g#5:4 f5:4 g5:4 f5:4 d5:4 b4:4 c5:4 g4:4 c5:4 d#5:4 d5:4 a#4:4 d5:4 f5:4 d#5:4 c5:4 d#5:4 g#5:4 g5:8 b5:8 c6:6 b5:2 c6:8 c#6:6 c6:2 g#5:8 b5:4 g5:4 f5:4 d5:4 c5:12 r:4')
    h = progression('Cm | Cm | G# | G7 | Cm | Cm | Fm | G7 | Cm | A# | G# | G7 | Cm | C# | G7 | Cm')
    vln, vc, cb = s.part('violins', STRINGS, 104, 46, 76), s.part('cellos', CELLO, 112, 62, 66), s.part('basses', BASS, 112, 60, 60); tpt, horn, tbn, tuba = s.part('trumpets', TRUMPET, 92, 82, 84), s.part('horns', HORN, 104, 90, 90), s.part('trombones', TROMBONE, 100, 88, 80), s.part('tuba', TUBA, 104, 60, 76); cho = s.part('choir', CHOIR, 92, 64, 110); bell = s.part('bells', TUBULAR, 88, 84, 110); timp = s.part('timpani', TIMP, 108, 64, 84); kit = s.part('machine', 0, 100, 64, 60, drums=True); xyl = s.part('xylophone', 13, 74, 88, 70)
    for r, at in ((0, 0), (1, n)):
        for st, ln, ch in h:
            bar = st // 16; step = [4, 2, 1, 1][bar // 4] if r == 0 else [2, 1, 1, 1][bar // 4]; root = 36 + ((ch[2] - 36) % 12); cell = [0, 7, 12, 7, 3 if 3 in ch[1] else 4, 7, 12, 7]
            for k, t in enumerate(range(0, ln, step)): vc.note(at + st + t, step, root + (cell[k % 8] if step < 4 else 0), 92 - (0 if t % 4 == 0 else 14), 0.72)
            cb.note(at + st, ln, root - 12, 92, 0.95); tuba.note(at + st, 6, root - 12 if root > 38 else root, 88, 0.8)
        kitbar(kit, 16, [(KICK, 'X...X...X...X...', 98), (ANVIL, '....X.......X...', 54), (WOOD_HI, 'X.......X.......', 60), (WOOD_LO, '....X.......X...', 54)], at)
        kitbar(kit, 12, [(SNARE, 'x...X...x...X...', 58)], at + 64); kitbar(kit, 8, [(SNARE, 'x.xxX.xxx.xxX.xx', 74), (HAT, 'xxxxxxxxxxxxxxxx', 40)], at + 128); kitbar(kit, 4, [(TOM1, 'X..X..X.X..X..X.', 96), (TOM2, '..X..X...X..X...', 80)], at + 192)
        melody(horn, a, at, 0, 96, 0.96); melody(tbn, a, at, -12, 80, 0.94)
        if r: melody(tpt, a, at, 0, 88, 0.94); melody(vln, a, at, 12, 92, 1.0); pad(cho, h, 55, 72, 72, at); melody(xyl, a, at, 12, 60, 0.6)
        else: pad(cho, h[8:], 55, 72, 58, at)
        for b in range(0, 16, 4): bell.note(at + b * 16, 16, 60 if b % 8 == 0 else 55, 84, 1.0); timp.note(at + b * 16, 4, 36, 112); kit.note(at + b * 16, 8, CRASH, 60 + b * 2)
        roll(timp, at + n - 16, 16, 43, 40, 116); roll(kit, at + n - 8, 8, SNARE, 50, 112)
    return s


@song
def ada():
    s = Song('ada', 72, 16, 'エイダ', seed=7, bar16=12); up = lambda ns: [(t, l, p + (1 if p % 12 in (5, 0) and True else 0)) for t, l, p in ns]
    tune = up(parse(A1)[0]); tune2, n2 = parse('f#5:4 b5:4 a5:4 g5:8 f#5:4 e5:4 a5:4 g5:4 f#5:8 d5:4 b4:4 e5:4 f#5:4 g5:8 b5:4 a5:4 g5:4 c#5:4 d5:12')
    h = progression('D | D | G | A7 | D | Bm | G A7 | D | Bm | G | A7 | D | Em | G | A7 | D', 12)
    pf, vln, vla, vc, ob, hp = s.part('piano', PIANO, 104, 58, 90), s.part('violins', SLOW_STR, 92, 46, 110), s.part('strings', STRINGS, 66, 78, 110), s.part('cellos', CELLO, 92, 66, 100), s.part('oboe', OBOE, 84, 80, 96), s.part('harp', HARP, 84, 84, 100)
    melody(pf, tune, 0, 0, 78, 1.2); melody(ob, tune2, 96, 0, 76, 1.0); melody(vln, tune2, 96, 0, 62, 1.0); arp(pf, h[:9], 50, 66, 2, (0, 1, 2, 3, 2, 1), 44); arp(hp, h[9:], 50, 74, 2, (0, 1, 2, 3, 2, 1), 58); pad(vla, h, 55, 71, 42); bassline(vc, h, 38, 66, 0, 'whole', 1.0); melody(vln, tune, 0, 0, 40, 1.0)
    return s


@song
def mack():
    s = Song('mack', 138, 16, 'イーロン・マック', seed=8)
    a, n = parse('r:4 e4:2 g4:2 a4:4 a#4:2 b4:2 r:2 d5:4 b4:2 a4:2 g4:2 e4:4 r:4 e4:2 g4:2 a4:4 a#4:2 b4:2 e5:10 d5:2 b4:4 r:4 a4:2 c5:2 d5:4 d#5:2 e5:2 r:2 g5:4 e5:2 d5:2 c5:2 a4:4 r:4 e4:2 g4:2 a4:4 a#4:2 b4:2 e4:12 r:4')
    h = progression('E7 | E7 | E7 | E7 | A7 | A7 | E7 | E7')
    gt, bs, br, sx, org = s.part('guitar', DIST, 80, 50, 40), s.part('bass', SLAP, 112, 62, 30), s.part('brass', BRASS, 96, 80, 50), s.part('sax', SAX, 96, 44, 50), s.part('organ', ORGAN, 58, 86, 50); kit = s.part('drums', 0, 108, 64, 34, drums=True)
    for r, at in ((0, 0), (1, n)):
        for st, ln, ch in h:
            root = 28 + ((ch[2] - 28) % 12)
            for t, o, l in ((0, 0, 3), (4, 0, 1), (6, 7, 2), (8, 10, 2), (10, 12, 2), (13, 10, 1), (14, 7, 2)): bs.note(at + st + t, l, root + o, 100, 0.8)
            for t in (0, 6, 12): gt.note(at + st + t, 2, root + 12, 84, 0.6); gt.note(at + st + t, 2, root + 19, 84, 0.6)
            for t in ((4, 10) if r else (4,)):
                for p in tones(ch, 60, 76)[:4]: br.note(at + st + t, 2, p, 92, 0.5)
        melody(sx if r == 0 else gt, a, at, 0, 96, 0.9); melody(sx, a, at, 0, 80, 0.9) if r else None; pad(org, [(st, ln, (c[0], (0, 7, 10), c[2])) for st, ln, c in h], 57, 72, 44, at)
        kitbar(kit, 8, [(KICK, 'X.....X.X..x....', 108), (SNARE, '....X.......X...', 104), (HAT, 'X.x.X.x.X.x.X.x.', 58), (COWBELL, 'X...X...X...X...', 44)], at); kitbar(kit, 1, [(SNARE, '........xxxxXXXX', 96)], at + n - 16)
    kit.note(0, 8, CRASH, 100); return s


@song
def win():
    s = Song('win', 144, 3, '止めた！', once=True, seed=9)
    m, _ = parse('a4:2 d5:2 e5:2 f#5:4 e5:2 f#5:2 g5:2 b5:4 a5:4 f#5:2 a5:2 d6:12'); h = progression('D | G A | D')
    for nm, pr, v, sh, pan in (('trumpets', TRUMPET, 96, 0, 76), ('violins', STRINGS, 90, 12, 46), ('glockenspiel', GLOCK, 70, 12, 88), ('accordion', ACCORDION, 74, 0, 40)): melody(s.part(nm, pr, v, pan, 80), m, 0, sh, 96, 0.92)
    pad(s.part('horns', HORN, 88, 90, 84), h, 50, 66, 78); bassline(s.part('tuba', TUBA, 100, 60, 70), h, 36, 96, 0, 'quarter', 0.7); tm = s.part('timpani', TIMP, 100, 64, 80); roll(tm, 26, 6, 45, 40, 100); tm.note(32, 8, 38, 112); k = s.part('drums', 0, 96, 64, 60, drums=True); kitbar(k, 2, [(SNARE, 'x.x.X.x.x.x.XxXx', 74), (WOOD_HI, 'X...X...X...X...', 60)]); k.note(32, 10, CRASH, 104)
    return s


MARIMBA, XYLO, UPRIGHT, MUTE, BRUSH = 12, 13, 32, 59, 40
def swing(notes, k=0.62): return [(t + (k if t % 4 == 2 else 0), l - (k if t % 4 == 2 else 0) + (k if (t + l) % 4 == 2 else 0), p) for t, l, p in notes]
def cells(*texts): return [parse(x) for x in texts]


@song
def manchester():
    # 1950: a dance band on the wireless, on a wet evening. The clarinet makes something up; the vibraphone says it again, note for note. At first it waits its turn. Then it comes in a bar later,
    # then with the clarinet, and at the end it is the one that begins
    s = Song('manchester', 104, 40, '雨の大通り', seed=11); P1, P2, P3, P4 = (swing(x[0]) for x in cells('c5:4 a4:2 c5:2 d5:4 f5:4 g5:6 f5:2 d5:4 c5:4', 'a5:4 g5:2 f5:2 d5:6 c5:2 d5:4 f5:2 g5:2 f5:8', 'f5:2 g5:2 a5:4 c6:4 a5:2 g5:2 a5:4 g5:2 f5:2 g5:8', 'd5:4 c5:2 a4:2 c5:4 d5:4 f5:12 r:4'))
    turn = 'F Dm7 | Dm7/G Gm7/C'; h = progression(' | '.join([turn] * 8 + ['Dm | Dm | Gm | A7 | Dm | Dm | Gm | A7'] + [turn] * 8)); n = 40 * 16
    cla, vib = s.part('clarinet', CLARINET, 98, 48, 78), s.part('vibraphone', VIBES, 104, 84, 100); str_, low = s.part('strings', SLOW_STR, 70, 60, 104), s.part('low strings', STRINGS, 66, 52, 100); bs, br = s.part('bass', UPRIGHT, 90, 62, 46), s.part('brushes', BRUSH, 122, 66, 60, drums=True); mt, hp = s.part('muted trumpet', MUTE, 98, 92, 96), s.part('harp', HARP, 74, 36, 100); fl = s.part('flute', FLUTE, 62, 40, 96); tick = s.part('clock', 0, 60, 70, 60, drums=True)
    for i, (a, b) in enumerate(((P1, 0), (P2, 0), (P3, 0), (P4, 0))): melody(cla, a, i * 64, 0, 82, 0.96); melody(vib, a, i * 64 + 32, 0, 82, 1.5)                     # it waits its turn
    m1, m2 = swing(parse('a4:4 d5:4 e5:4 f5:4 f5:8 e5:4 d5:4 g5:6 f5:2 e5:4 d5:4 c#5:4 e5:4 a4:8')[0]), 256; melody(cla, m1, m2, 0, 78, 1.0); melody(vib, m1, m2 + 64, 0, 78, 1.5); melody(fl, m1, m2 + 64, 12, 44, 1.0); melody(mt, parse('r:48 a4:6 g4:2 e4:8 r:48 e5:6 c#5:2 a4:8')[0], m2, 0, 62, 0.9)
    t = 384
    for i, a in enumerate((P1, P2, P3, P4)): melody(cla, a, t + i * 32, 0, 82, 0.96); melody(vib, [(x + 16, l, q) for x, l, q in a if x + 16 < 128 - i * 32 + 16], t + i * 32, 0, 78, 1.4)                                                                            # it does not wait any more
    for i, a in enumerate((P1, P2)): melody(cla, a, t + 128 + i * 32, 0, 82, 0.96); melody(vib, a, t + 128 + i * 32, 12, 84, 1.4)                                       # with it
    for i, a in enumerate((P3, P4)): melody(vib, a, t + 192 + i * 32, 12, 92, 1.4); melody(cla, [m for m in a if m[0] < 28], t + 192 + i * 32 + 4, 0, 62, 0.9)          # before it
    pad(str_, h, 55, 74, 50, 0, 3); pad(low, [q for q in h if q[0] >= 256], 43, 60, 46, 0, 2)
    for st, ln, ch in h:
        r0 = 33 + ((ch[2] - 33) % 12)
        for k in range(0, ln, 4): p = r0 if k % 8 == 0 else (r0 + 7 if r0 + 7 < 48 else r0 - 5); bs.note(st + k, 4, p, 92 if k % 8 == 0 else 80, 0.86)
    for b in range(40):
        for k in range(4): br.note(b * 16 + k * 4, 4, RIDE if b >= 16 else HAT, 44 if k % 2 else 34); br.note(b * 16 + k * 4 + 2.62, 1.4, RIDE if b >= 16 else HAT, 26)
        for k in (1, 3): br.note(b * 16 + k * 4, 3, SNARE, 52)
        for k in (0, 2): br.note(b * 16 + k * 4, 4, 40, 34)
        if b % 8 == 7: br.note(b * 16 + 14.62, 1, SNARE, 46); br.note(b * 16 + 13.2, 1, SNARE, 34)
    for t0 in (0, 256, 384, 512): gliss(hp, t0 - 8 if t0 else n - 8, 8, 60, 88, scale('f', 'major'), 46)
    for i in range(384, n, 4): tick.note(i, 2, WOOD_HI if i % 8 else WOOD_LO, 30 + (i - 384) // 16, human=False)
    vib.swell(384, 512, 84, 112); cla.swell(576, 632, 100, 62); cla.expr(0, 100); vib.expr(0, 92)
    return s


@song
def lab():
    # a machine at its lessons: the same eight bars four times over. Whatever it gets wrong is put right on the next round, so there are fewer wrong notes every time; the last time there are none, and it goes faster than it was taught
    import random
    s = Song('lab', 116, 32, '計算機室', seed=12); rg = random.Random(1958); tune, n = parse('a4:4 d5:2 e5:2 f5:4 e5:2 d5:2 f5:2 e5:2 d5:4 a4:4 r:4 g5:4 f5:2 e5:2 d5:4 g5:2 f5:2 e5:4 c#5:4 a4:4 r:4 d5:4 e5:2 f5:2 a5:4 g5:2 f5:2 g5:4 f5:2 d5:2 a#4:4 d5:4 g4:4 a#4:2 d5:2 e5:4 c#5:2 e5:2 d5:12 r:4')
    h = progression('Dm | Dm | Gm | A7 | Dm | A# | Gm A7 | Dm'); known = set()
    mar, xy = s.part('marimba', MARIMBA, 112, 56, 70), s.part('xylophone', XYLO, 96, 84, 84); low, cb = s.part('low strings', SLOW_STR, 84, 52, 108), s.part('basses', BASS, 92, 62, 80); piz = s.part('pizzicato', PIZZ, 88, 40, 80); tr, bell = s.part('tremolo', TREM, 62, 76, 110), s.part('bells', TUBULAR, 56, 88, 118); bcl = s.part('bassoon', BASSOON, 74, 72, 90); re_ = s.part('relays', 0, 108, 64, 56, drums=True); hn = s.part('horns', HORN, 70, 92, 100)
    for r in range(4):
        at = r * n; left = [i for i in range(len(tune)) if i not in known]; rg.shuffle(left); keep = [0.3, 0.62, 0.85, 1][r]
        for i in left:
            if len(known) < keep * len(tune): known.add(i)
        for i, (t, l, p) in enumerate(tune):
            if i in known: mar.note(at + t, l, p, 88, 0.9); (xy.note(at + t, l, p + 12, 66, 0.8) if r == 3 else None)
            else: pool = [q for q in tones(chord_at(h, t), p - 9, p + 9) if q != p]; mar.note(at + t, min(l, 2), rg.choice(pool), 64, 0.5); re_.note(at + t, 1, CLAVES, 40, human=False)      # wrong: a dry click with it
        if r == 3: melody(mar, [(t + 2, 2, p) for t, l, p in tune if l >= 4], at, 0, 58, 0.7)
        pad(low, h, 41, 60, [40, 44, 50, 56][r], at); bassline(cb, h, 28, [58, 64, 72, 82][r], at, ['whole', 'half', 'half', 'quarter'][r], 0.9)
        for st, ln, ch in h:
            for k in range(0, ln, 4):
                for q in tones(ch, 57, 70)[:2 + (r > 1)]: piz.note(at + st + k + 2, 2, q, 44 + 7 * r, 0.5)
        if r: melody(bcl, [(t, l, p) for t, l, p in parse('d3:16 f3:16 g3:16 e3:16 d3:16 a#2:16 g2:8 a2:8 d3:16')[0]], at, 0, 46 + 6 * r, 1.0)
        if r > 1: pad(tr, [(st, ln, (ch[0], (0, 7), ch[2])) for st, ln, ch in h], 69, 86, 30 + 8 * (r - 2), at, 2)
        if r == 3: melody(hn, parse('d4:16 f4:16 g4:16 a4:16 a4:16 a#4:16 a#4:8 g4:8 a4:16')[0], at, 0, 54, 1.0)
        for k in range(0, n, 2): re_.note(at + k, 1, WOOD_HI if k % 8 == 0 else WOOD_LO if k % 4 == 0 else SIDE, [40, 32, 18][0 if k % 8 == 0 else 1 if k % 4 == 0 else 2] + 5 * r, human=False)
        bell.note(at, 16, 50, 52 + 6 * r, 1.0)
    return s


@song
def empty():
    # 2045 by night. Two music boxes: one is the hero's. The other is a hair out of tune and plays what the first one plays, a little nearer to it with every phrase, until there is no telling who is playing
    s = Song('empty', 66, 32, 'だれもいない', seed=13, bar16=12); box, dbl = s.part('music box', MUSICBOX, 106, 52, 112), s.part('the other', MUSICBOX, 96, 80, 118, cents=-24); air, ooh = s.part('air', WARM, 70, 64, 112), s.part('voices', OOHS, 66, 64, 122); cb, hrt = s.part('basses', BASS, 72, 62, 96), s.part('heart', TIMP, 84, 60, 90); trem = s.part('tremolo', TREM, 92, 40, 116); bell = s.part('bells', TUBULAR, 50, 90, 122)
    hollow = [(st, ln, (ch[0], (0, 7), ch[2])) for st, ln, ch in HARM]
    for r, at in ((0, 0), (1, NT)):
        for ph in range(4):
            a, b = ph * 48, ph * 48 + 48; notes = [m for m in TUNE if a <= m[0] < b]; lag = [8, 6, 4, 3, 2, 1, 0, 0][r * 4 + ph]; gone = [] if r else [1, 5]
            for i, (t, l, p) in enumerate(notes):
                if i not in gone and not (r == 1 and ph == 3 and i > 3): box.note(at + t, l, p + 12, 66 - 3 * ph * r, 1.7)          # (at the very end the hero's own stops)
                dbl.note(at + t + lag, l, p + 12, 36 + 6 * (r * 4 + ph), 1.7)
        pad(air, hollow, 45, 69, 42 + 8 * r, at); bassline(cb, HARM, 26, 48 + 12 * r, at, 'whole', 1.0)
    pad(ooh, hollow, 57, 76, 40, NT, 2); pad(trem, [q for q in hollow if q[0] >= 96], 70, 88, 50, NT, 2)
    for i in range(NT, 2 * NT, 12): hrt.note(i, 2, 38, 46 + (i - NT) // 12 * 2, human=False); hrt.note(i + 3, 2, 38, 34 + (i - NT) // 12 * 2, human=False)
    for i in (0, 96, 192, 288): bell.note(i, 12, 50, 40, 1.0)
    return s


@song
def boss2():
    # four players and one tune: a round. Each comes in two bars after the one before with exactly the same notes; which of them made it up cannot be heard. In the last part they stand only one bar apart
    s = Song('boss2', 146, 48, 'ぜんぶ、ぼくです', seed=14); g = 'Dm Gm | A7 Dm'
    c1, c2, c3, c4 = 'd5:6 e5:2 f5:4 g5:4 a5:6 g5:2 f5:4 d5:4', 'a5:2 g5:2 f5:2 e5:2 d5:2 e5:2 f5:2 d5:2 e5:2 f5:2 e5:2 c#5:2 d5:4 a4:4', 'r:2 f5:2 r:2 f5:2 r:2 d5:2 a#4:4 r:2 c#5:2 r:2 e5:2 r:2 f5:2 a5:4', 'a4:4 d5:4 d5:4 a#4:4 a4:8 a4:4 d4:4'
    A = parse(' '.join((c1, c2, c3, c4)))[0]; n8 = 128; M = 16; h1 = progression(' | '.join([g] * 9)); h2 = progression('A# | C | Dm | Dm | Gm | A# | A7 | A7'); h3 = progression(' | '.join([g] * 11))
    B, _ = parse('f5:4 a#5:4 a5:2 g5:2 f5:4 e5:4 g5:4 c6:6 a#5:2 a5:4 f5:4 d5:4 f5:4 a5:12 r:4 a#5:4 g5:4 a#5:2 a5:2 g5:4 f5:4 d5:4 f5:4 a#5:4 a5:4 e5:4 c#5:4 e5:4 a5:8 g5:4 e5:4')
    tpt, cla, acc, xyl = s.part('trumpets', TRUMPET, 92, 78, 74), s.part('clarinets', CLARINET, 100, 40, 74), s.part('accordion', ACCORDION, 112, 30, 60), s.part('xylophone', XYLO, 124, 94, 64); bone, vln = s.part('trombones', TROMBONE, 84, 88, 78), s.part('violins', STRINGS, 98, 48, 74); vc, cb = s.part('cellos', CELLO, 100, 60, 66), s.part('basses', BASS, 108, 62, 50); hn = s.part('horns', HORN, 80, 96, 84); timp = s.part('timpani', TIMP, 96, 64, 76); kit = s.part('drums', 0, 98, 64, 44, drums=True); piz = s.part('pizzicato', PIZZ, 96, 44, 60)
    who = ((cla, 0, 92, 0.86), (acc, 0, 88, 0.84), (xyl, 12, 98, 0.6), (tpt, 0, 84, 0.84))
    t1, t2, t3 = 0, 18 * M, 26 * M
    for i, (p, sh, v, lg) in enumerate(who): melody(p, [m for m in A + [(t + n8, l, q) for t, l, q in A] if 2 * M + i * 2 * M + m[0] < 18 * M], t1 + 2 * M + i * 2 * M, sh, v, lg)
    melody(vln, B, t2, 0, 86, 0.98); melody(tpt, B, t2, 0, 76, 0.86); under(bone, B, h2, t2, 74, 0.9, -12); pad(hn, h2, 50, 67, 62, t2); melody(xyl, [m for m in B if m[0] % 8 == 0], t2, 12, 70, 0.6)
    order = (vln, 12, 80, 0.94), *who
    for i, (p, sh, v, lg) in enumerate(order): melody(p, [m for m in (A + [(t + n8, l, q) for t, l, q in A] + [(t + 2 * n8, l, q) for t, l, q in A]) if (0 if i < 2 else (i - 1) * 2 * M) + m[0] < 22 * M], t3 + (0 if i < 2 else (i - 1) * 2 * M), sh, v, lg)
    for at, h in ((0, h1), (t2, h2), (t3, h3)): bassline(cb, h, 28, 96, at, 'octaves'); bassline(vc, h, 40, 82, at, 'eighth')
    for at, h in ((0, h1), (t3, h3)):
        for st, ln, ch in h:
            for k in range(0, ln, 4):
                for p in tones(ch, 57, 70)[:3]: piz.note(at + st + k + 2, 2, p, 66, 0.5)
    pad(hn, h3[22:], 50, 66, 58, t3); pad(bone, h3[22:], 43, 58, 58, t3)
    kitbar(kit, 18, [(WOOD_HI, 'X...X...X...X...', 60), (WOOD_LO, '..X...X...X...X.', 50), (KICK, 'X.....x.X.......', 92), (SNARE, '....X.......X..x', 78), (HAT, 'x.x.x.x.x.x.x.x.', 40)], 0)
    kitbar(kit, 8, [(KICK, 'X...x...X...x...', 94), (SNARE, '....X.......X...', 92), (HAT, 'x.x.x.x.x.x.x.x.', 46), (TOM1, '..........x.x...', 70)], t2)
    kitbar(kit, 22, [(WOOD_HI, 'X...X...X...X...', 66), (WOOD_LO, '..X...X...X...X.', 54), (KICK, 'X..x..x.X..x....', 98), (SNARE, '....X..x....X..x', 94), (HAT, 'x.x.x.x.x.x.x.x.', 46)], t3)
    for at in (0, t2, t3, t3 + 8 * M): kit.note(at, 8, CRASH, 96)
    for at in (t2 - 8, t3 - 8, 48 * M - 8): roll(kit, at, 8, SNARE, 40, 104)
    for k in range(0, 48): timp.note(k * M, 4, 38 if not 18 <= k < 26 else 34 + (h2[k - 18][2][2] - 34) % 12, 88 if k % 2 == 0 else 74)
    roll(timp, 46 * M, 2 * M, 45, 40, 96)
    return s


def jingle(name, bpm, parts, loud=-17, seed=30):
    def f():
        s = Song(name, bpm, 1, name, once=True, seed=seed)
        for nm, pr, v, pan, notes, shift, vel, leg in parts: melody(s.part(nm, pr, v, pan, 90, drums=pr is None) if pr is not None else s.part(nm, 0, v, pan, 80, drums=True), parse(notes)[0], 0, shift, vel, leg)
        return s
    f.__name__ = name; SONGS.append(f)
jingle('j_levelup', 138, [('trumpets', TRUMPET, 92, 70, 'd5:1 f#5:1 a5:1 d6:3 b5:1 d6:9', 0, 96, 0.9), ('glockenspiel', GLOCK, 84, 88, 'd5:1 f#5:1 a5:1 d6:3 b5:1 d6:9', 12, 88, 1.4), ('horns', HORN, 86, 50, 'd4:3 f#4:3 g4:1 a4:9', 0, 84, 0.95)])
jingle('j_rest', 100, [('music box', MUSICBOX, 112, 60, 'a4:2 d5:2 e5:2 f#5:4 e5:2 d5:4', 12, 84, 1.6), ('harp', HARP, 92, 84, 'd3:2 a3:2 d4:2 f#4:2 a4:2 d5:6', 0, 76, 1.8), ('strings', SLOW_STR, 80, 46, 'd4:16', 0, 58, 1.0)])
jingle('j_chest', 150, [('glockenspiel', GLOCK, 92, 80, 'e5:1 g5:1 b5:1 e6:5 r:8', 12, 90, 1.5), ('pizzicato', PIZZ, 110, 50, 'e4:1 g4:1 b4:1 e5:2 r:11', 0, 96, 0.8), ('accordion', ACCORDION, 70, 60, 'r:3 e5:5 r:8', 0, 72, 0.9)])
jingle('j_chime', 92, [('bells', TUBULAR, 96, 64, 'd4:6 a4:10', 0, 88, 1.0), ('music box', MUSICBOX, 84, 80, 'd5:2 e5:2 f#5:2 a5:10', 12, 70, 1.6)])
jingle('j_key', 126, [('music box', MUSICBOX, 100, 60, 'a4:2 d5:2 e5:2 f5:4 d5:6', 12, 90, 1.5), ('strings', TREM, 76, 50, 'd4:16', 0, 60, 1.0), ('clarinet', CLARINET, 84, 80, 'f4:6 e4:4 d4:6', 0, 70, 0.98)])
jingle('j_encounter', 160, [('orchestra', HIT, 92, 64, 'r:3 d4:3 r:10', 0, 108, 0.9), ('tremolo', TREM, 92, 48, 'd5:1 d#5:1 e5:1 f5:7 r:6', 0, 92, 1.0), ('alarm', TUBULAR, 70, 84, 'a5:1 a5:1 a5:1 a5:1 a5:1 a5:1 r:10', 12, 90, 0.5)])

LOUD = {'title': -17.5, 'tokyo': -20, 'london': -18.5, 'works': -20, 'battle': -16, 'boss': -15.5, 'ada': -19, 'mack': -17, 'manchester': -19, 'lab': -19.5, 'empty': -21, 'boss2': -15.5, 'win': -16, 'j_levelup': -16, 'j_rest': -18, 'j_chest': -18, 'j_chime': -18, 'j_key': -18, 'j_encounter': -16}

def make(fn, mdir, out):
    s = fn(); s.write(os.path.join(mdir, s.name + '.mid'), 1 if s.once else 3); loop = s.len16 * 15 / s.bpm; wav = os.path.join(mdir, s.name + '.wav'); Rd.synth(os.path.join(mdir, s.name + '.mid'), wav); x = Rd.load(wav); R = Rd.RATE
    if s.once:
        env = np.abs(x).max(axis=1); idx = np.nonzero(env > 10 ** (-58 / 20))[0]; x = x[:min(len(x), (idx[-1] if len(idx) else len(x)) + R // 10)].copy(); f = min(len(x), int(R * 0.4)); x[-f:] *= np.linspace(1, 0, f)[:, None]
    else: L = int(round(loop * R)); x = x[L:2 * L].copy()
    rms = float(np.sqrt(np.mean(x ** 2))) or 1e-9; peak = float(np.abs(x).max()) or 1e-9; g = min(10 ** (LOUD[s.name] / 20) / rms, 0.9 / peak); mp3 = os.path.join(out, s.name + '.mp3'); Rd.save_mp3(x * g, mp3, 104); os.remove(wav)
    return s.name, {'loop': round(loop, 6) if not s.once else None, 'len': round(len(x) / R, 3), 'once': s.once}, f'{s.name:12s} {s.bpm:3d} bpm {len(x) / R:6.2f} s  gain {20 * np.log10(g):+5.1f} dB (peak {20 * np.log10(peak * g):5.1f})  {os.path.getsize(mp3) // 1024} KB'

if __name__ == '__main__':
    mdir, out = sys.argv[1], sys.argv[2]; os.makedirs(mdir, exist_ok=True); os.makedirs(out, exist_ok=True); only = sys.argv[3:]; meta = {}; js = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'music.js')
    if only and os.path.exists(js): t = open(js).read(); meta = json.loads(t[t.index('G.MUSIC = ') + 10:t.index('; })(')])
    with ThreadPoolExecutor(4) as ex:
        for name, m, line in ex.map(lambda f: make(f, mdir, out), [f for f in SONGS if not only or f.__name__ in only]): meta[name] = m; print(line, flush=True)
    open(js, 'w').write('// Made by tools/music/songs.py: how long each recording loops, or lasts\n(function (G) { G.MUSIC = ' + json.dumps(meta, separators=(',', ':')) + '; })(globalThis.G = globalThis.G || {});\n')
