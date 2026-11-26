# DrinkNN research code

* `feat.py` computes per-frame features for every ESC-50 clip.
* `evaluate.py` and `evaluate_lib.py` run 5-fold cross-validation for the hand-tuned DSP detector, logistic regression and gradient-boosted trees, and write `results.json`.
* `export.py` trains the final gradient-boosted trees and exports `sound_model.json` (the format `public/models/sound_model.json` uses) plus `fixtures.json` for checking that the JavaScript port matches.

Clone ESC-50 into this folder first (it is ignored by git).
