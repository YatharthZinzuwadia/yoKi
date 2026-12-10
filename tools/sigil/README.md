# The sigil pipeline (v3, 2026-12-09)

The sigil is a front-facing engraved portrait. Two steps:

1. **Measure + engrave** (cloud or any machine with Python): from a photo of you, fit 68 face
   landmarks, straighten the head, cut you from the background, close the mouth, and turn the
   light into engraving lines. Output: `engraving.json` (`lm`, `rim`, `paths`).
   Tools: `pip install opencv-contrib-python-headless potracer` and the LBF model
   `lbfmodel.yaml` from github.com/kurnianggoro/GSOC2017 (data/lbfmodel.yaml). The night-build
   scripts that did this are summarised below; re-create them in `tools/sigil/` when redoing it.
2. **Draw** (`python tools/sigil/build_sigil.py`): the defining lines and every marker are
   drawn around the measured landmarks; writes `src/ui/sigil/paths.ts` and `preview.svg`.

## Redo it with a better photo (recommended)

Send Claude a front-facing photo: neutral or stern expression, even light, shoulders in frame,
ideally arms crossed with the kada visible. Claude re-runs step 1 on it and step 2 adapts.

## How step 1 worked (night build)

- Landmarks: `cv2.CascadeClassifier(haarcascade_frontalface_default)` → `cv2.face.createFacemarkLBF()`.
- Straighten: rotate so the eye line is level (the photo was tilted 7.6°).
- Cut out: `cv2.grabCut` with a rectangle round the person, keep the biggest component.
- Close the mouth: fill the lip polygon (landmarks 48–59) with the lip's own tone.
- Engrave: a bilateral-filtered grey image, normalised inside the body; three families of
  parallel lines (skin: gently curved, −10°, 1.9 units apart; hair: sweeping, 200°; clothes:
  62°, sparse). A line is drawn where the light is: every line if bright, every 2nd if mid,
  every 3rd if dim; segments shorter than 3 points are dropped. Simplified with approxPolyDP.
- Silhouette (`rim`): the outer contour of the cut-out.
