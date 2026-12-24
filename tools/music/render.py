#!/usr/bin/env python3
"""Play the MIDI files of compose.py through FluidSynth (MuseScore General, MIT licence) and make the game's music
files: for a looping song, the middle of its three times over (it carries the reverb of the time before, so it loops
without a seam); for a short piece, the piece and its reverb, faded at the end. All are brought to one loudness and
written as MP3.  Usage: python3 render.py <mididir> <outdir>      (writes <name>.mp3 and music.json, and src/data/music.gen.js)"""
import json, os, subprocess, sys
import numpy as np

SF = '/usr/share/sounds/sf3/MuseScore_General_Lite.sf3'
RATE = 44100


def synth(mid, wav):
    subprocess.run(['fluidsynth', '-ni', '-q', '-T', 'wav', '-O', 'float', '-F', wav, '-r', str(RATE), '-g', '0.5',
                    '-o', 'synth.polyphony=768', '-o', 'synth.reverb.active=1', '-o', 'synth.reverb.room-size=0.8',
                    '-o', 'synth.reverb.damp=0.32', '-o', 'synth.reverb.width=0.95', '-o', 'synth.reverb.level=0.72',
                    '-o', 'synth.chorus.active=0', SF, mid], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def load(wav):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', wav, '-f', 'f32le', '-acodec', 'pcm_f32le', '-ac', '2', '-ar', str(RATE), '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()


def save_mp3(x, path, kbps=112):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', f'{kbps}k', path], input=x.astype(np.float32).tobytes(), check=True)


def main():
    mdir, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    songs = json.load(open(os.path.join(mdir, 'songs.json')))
    meta = {}
    for name, s in songs.items():
        wav = os.path.join(mdir, name + '.wav')
        synth(os.path.join(mdir, name + '.mid'), wav)
        x = load(wav)
