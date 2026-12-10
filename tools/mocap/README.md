# tools/mocap — motion capture → yoKi clips

`bvh_to_clip.py` turns BVH files into the clip library the film plays
(`public/motion/library.json`). Full how-to: `.claude/skills/yoki-motion/SKILL.md`.
Why it works this way: `docs/research/animation-and-motion.md`.

```powershell
pip install numpy scipy pillow
# the raw BVH files live OUTSIDE the repo (default: ..\mocap-src next to the repo folder)
git clone --filter=blob:none --no-checkout https://github.com/sfd158/cmu-mocap ..\cmu-mocap
cd ..\cmu-mocap; git checkout HEAD -- data/007/07_01.bvh   # one file per clip you need
# copy the .bvh files you checked out into ..\mocap-src, then from the repo:
python tools/mocap/bvh_to_clip.py sheet ..\mocap-src\07_01.bvh 07_01.png 1.0   # look first
python tools/mocap/bvh_to_clip.py build                                          # rebuild
```

`clips.json` lists every clip: source file, the seconds kept, loop or not. The 43 clips used in
v2 come from these CMU takes (free for any use; CMU and B. Hahne place no restrictions):
07_01 08_04 91_14 137_42 137_24 16_33 77_02 139_02 137_23 137_41 40_10 18_08 22_21 13_04 18_12
82_05 111_09 113_15 05_02 05_12 55_01 111_05 141_12 13_17 14_01 143_23 144_20 22_12 90_16
140_01 79_36 79_72 79_71 113_24 69_18 82_06 13_14 79_70 80_44 14_17 77_04 141_27 142_13.

Dance (2026-12-11): `full: true` keeps the whole body's turning (floor work, handstands); `bpm` is the
take's own tempo, conformed to 120. Clips: b_top (85_11.bvh), b_top2 (85_14.bvh), b_groove (85_03.bvh), b_foot (85_04.bvh), b_freeze (85_04.bvh), b_power (85_14.bvh), c_turn (05_06.bvh), c_leap (05_20.bvh), c_fold (05_04.bvh), c_high (05_08.bvh), c_phrase (05_18.bvh).
