#!/usr/bin/env python3
"""Do the notes sit together? For every quarter beat of each tune: how often do two different parts sound a semitone apart (drums left out)."""
import collections, sys, songs
for fn in songs.SONGS:
    s = fn()
    if s.once or (sys.argv[1:] and s.name not in sys.argv[1:]): continue
    n = int(s.len16); grid = [collections.defaultdict(set) for _ in range(n)]
    for p in s.parts:
        if p.drums: continue
        for t, l, pt, v in p.notes:
            a = int(round(t / 120)); b = max(a + 1, int(round((t + l * .9) / 120)))
            for k in range(a, min(b, n)): grid[k][p.name].add(pt)
    bad = tot = 0; worst = collections.Counter()
    for k in range(0, n, 4):
        ns = [(q, nm) for nm, v in grid[k].items() for q in v]; tot += 1; hit = False
        for i in range(len(ns)):
            for j in range(i + 1, len(ns)):
                if abs(ns[i][0] - ns[j][0]) in (1, 13) and ns[i][1] != ns[j][1]: hit = True; worst[tuple(sorted((ns[i][1], ns[j][1])))] += 1
        bad += hit
    print(f'{s.name:8s} {tot:4d} beats, {bad:3d} with a semitone between parts ({100 * bad / tot:.0f}%)', worst.most_common(3))
