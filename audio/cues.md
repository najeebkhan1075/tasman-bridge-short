# Tasman Bridge - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,102,672 samples = 64.639 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 2.7 LU, max momentary -8.0 LUFS, max short-term -11.8 LUFS
- Stems: voice -13.4 LUFS, music -24.0 LUFS, sfx -30.2 LUFS (voice gain +6.65 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 5.48 dB, active (>0.1 dB) on 21.01 % of samples, >0.5 dB on 11.51 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.2 LUFS
  Loudness range:
    LRA:         2.7 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.6 LUFS
    LRA high:  -12.9 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-4.20 | -11.6 | -21.1 | -42.5 | -21.0 | 9.5 | 8.5 | 1.3 |
| setting | 4.20-15.24 | -12.9 | -23.4 | -29.9 | -23.6 | 10.7 | 9.9 | 4.3 |
| action | 15.24-21.42 | -13.1 | -23.7 | -38.4 | -23.7 | 10.7 | 14.0 | 6.0 |
| burst (dropout) | 21.42-36.27 | -13.2 | -23.4 | -28.6 | -23.5 | 10.4 | 11.0 | 3.6 |
| return | 36.27-42.71 | -14.8 | -26.8 | -43.5 | -26.7 | 11.9 | 11.3 | 6.9 |
| bowl | 42.71-47.78 | -13.3 | -24.8 | -29.3 | -23.9 | 10.6 | 9.8 | 4.7 |
| consequence | 47.78-57.61 | -14.8 | -25.5 | -37.7 | -25.2 | 10.4 | 9.7 | 4.4 |
| callback | 57.61-64.64 | -13.9 | -25.2 | -38.8 | -25.6 | 11.7 | 21.5 | 11.8 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -10.6, setting -8.4, action -6.6, return -11.2, bowl -9.4, consequence -10.1, callback -6.9, dropout -6.6.

Rides (music only, dB): 4.60-5.10 s -3.0, 15.80-16.30 s -4.0, 56.80-57.30 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'killed eight people.' |
| 6.90 | 207 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.40 | 252 | full band: theme A3-A4 (cymbal) under the great vat holding thousands of barrels of porter |
| 16.00 | 480 | action: soft oompah as Crick watches the hoop, snare roll crescendo into the dead stop |
| 18.10 | 543 | DEAD STOP on the burst - music silent through the burst, the wave and the deadpan |
| 42.35 | 1270 | warm return: pad Bb - Eb/Bb - Bb - F7, soft low brass, vibes on 'Luckily, the brewery survived...' |
| 54.50 | 1635 | balloon: music-box theme A1 over the balloon analogy |
| 57.00 | 1710 | consequence: march returns soft, 6 whistlers, theme A1-A2 |
| 63.40 | 1902 | callback: relaxed swung version, laid-back vibes melody, walking pizzicato bass, brushes |
| 67.20 | 2016 | final Bb chord on 'drowned in beer', rings out, faded to silence at 67.60 |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.4 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | River Derwent air: wind, water (hook-setting) | -29 | -29.0 | -42.4 | +0.00 |
| 2 | 4.201 | 126.0 | family_murmur | traffic murmur on bridge deck | -10 | -16.0 | -29.5 | +0.00 |
| 3 | 10.026 | 300.8 | warning_clank | ship steel clank | -7 | -13.0 | -26.4 | +0.00 |
| 4 | 15.245 | 457.3 | hands_strain | tidal current whoosh | -10 | -16.0 | -29.4 | +0.00 |
| 5 | 21.417 | 642.5 | amb_blast (bed, integrated) | river rumble bed (strike-sinking) | -18 | -18.0 | -31.4 | +0.00 |
| 6 | 21.417 | 642.5 | impact_boom | pier impact boom, then quiet | -12 | -18.0 | -31.4 | +0.00 |
| 7 | 21.417 | 642.5 | release_clank | pier strike crash | -10 | -16.0 | -29.4 | +0.00 |
| 8 | 28.316 | 849.5 | exploded_hit | ship sinking: hull groan | -6 | -12.0 | -25.4 | +0.00 |
| 9 | 30.727 | 921.8 | house_wreck | water against the piers | -5 | -11.0 | -24.4 | +0.00 |
| 10 | 32.284 | 968.5 | doors_smash | darkness at the gap: hushed river | -5 | -11.0 | -24.4 | +0.00 |
| 11 | 32.284 | 968.5 | fall_whistle | stopped cars: quiet whoosh | -6 | -12.0 | -25.4 | +0.00 |
| 12 | 36.265 | 1088.0 | amb_farm2 (bed, integrated) | quiet river returns (luckily-analogy-memorial) | -30 | -30.0 | -43.4 | +0.00 |
| 13 | 42.711 | 1281.3 | cat_bell | plank toy clink | -16 | -22.0 | -35.4 | +0.20 |
| 14 | 42.711 | 1281.3 | empty_swell | plank settling swell | -10 | -16.0 | -29.4 | +0.00 |
| 15 | 42.711 | 1281.3 | squeeze_creak | plank creaks on stools | -9 | -15.0 | -28.4 | +0.00 |
| 16 | 45.095 | 1352.8 | empty_pop | stools knocked away soft pop | -5 | -11.0 | -24.4 | +0.00 |
| 17 | 47.781 | 1433.4 | survived_clank | ferry quiet clanks | -11 | -17.0 | -30.4 | +0.00 |
| 18 | 53.358 | 1600.7 | chickens_gone | rebuilt bridge murmur | -13 | -19.0 | -32.7 | +0.00 |
| 19 | 57.614 | 1728.4 | crater_steps | footsteps by the memorial | -16 | -22.0 | -35.4 | +0.00 |
| 20 | 58.414 | 1752.4 | theatre_step | quiet footstep 2/3 by the memorial | -16 | -22.0 | -35.4 | +0.20 |
| 21 | 59.214 | 1776.4 | theatre_step | quiet footstep 3/3 by the memorial | -16 | -22.0 | -35.4 | +0.00 |
| 22 | 63.739 | 1912.2 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.4 | +0.30 |
