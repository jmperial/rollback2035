"""Build the figures:   python build.py kinton son   (--fast: coarse, for a first look; no names: everybody)"""
import sys, time, multiprocessing as mp
def one(a):
    n, fast = a; import people as p, cast1, cast2, cast3, town, town50, townmod, townnow
    p.Q = 1.45 if fast else 1.; t = time.time()
    for m in (cast1, cast2, cast3, town, town50, townmod, townnow): m.Q = p.Q
    try: p.WHO[n](); return '%s %.0f s' % (n, time.time() - t)
    except Exception: import traceback; return n + ' FAILED\n' + traceback.format_exc()[-1500:]
if __name__ == '__main__':
    import people as p, cast1, cast2, cast3, town, town50, townmod, townnow
    a = sys.argv[1:]; names = [x for x in a if not x.startswith('--')] or list(p.WHO)
    with mp.get_context('spawn').Pool(min(4, len(names))) as q:
        for r in q.imap_unordered(one, [(n, '--fast' in a) for n in names]): print('  ', r, flush=True)
