# Tasman Bridge picture/sound timeline. DUR is the measured
# voice.wav duration; every beat is anchored to words.json (sentence-by-sentence
# estimated timings) and sentences.json (exact sentence starts).
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 67.599 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    """start time of the n-th occurrence of a word in words.json"""
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 4.201, 2: 10.026, 3: 15.245, 4: 19.446, 5: 23.482, 6: 28.316, 7: 30.727, 8: 32.284, 9: 36.265, 10: 40.3, 11: 42.711, 12: 45.095, 13: 47.781, 14: 53.358, 15: 57.614, 16: 60.934}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # setting: Hobart
SETTING_END = SENT[3]  # off course
HOOP = SENT[2]
SLIP = SENT[2]  # ship heading upstream
BURST_SENT = 21.417
BURST = 21.417
NOWARN = SENT[5]
BLAST = SENT[6]  # ship sinks
WALL = SENT[7]
GALLONS = SENT[8]  # darkness / gap
WAVE = SENT[8]
TEA = SENT[11]  # plank analogy
WAKE = SENT[14]  # rebuilt
SNAP = 21.417
DIED2 = SENT[14]
LUCKILY = SENT[9]
UNLUCKY = SENT[10]
VAT = SENT[11]
HOOPS = SENT[11]
STRAIN = SENT[3]  # tidal current
BALLOON = SENT[11]
POP = SENT[12]  # stools knocked away
AFTER = SENT[13]  # ferries / detour
CENTURY = SENT[15]
THEATRE = SENT[15]  # Rosny memorial
STILL = SENT[15]
END = DUR

# music dropout: silent from the pier strike through the deaths,
# returning at "Luckily" (deadpan double line).
QUAKE = BURST_SENT
DROPOUT_START = QUAKE
RETURN = LUCKILY
CRASH = SNAP
BOWL_ANALOGY = BALLOON
LAKE = THEATRE

# music sections (name, start, end) — also the mix level-automation sections.
# "action" is the 2 s build into the burst (snare roll into the dead stop);
# the burst itself is the dropout.
SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
