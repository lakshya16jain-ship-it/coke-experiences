# DrinkNN CNN: model card

**What it does.** Looks at frames from the check-in video and says whether a Coca-Cola can or bottle is in view, a different drink, or no drink at all. It is one signal inside DrinkNN; the "psst" sound model, the can-code reader and the risk score are the others.

**Classes.** `Coke can or bottle`, `Other drink`, `Nothing`. There is no "poured into a glass" class yet: we found fewer than 10 public photos of cola in a glass, so the app skips that check (and adds 8 risk points for "pour not checked") until real photos are collected.

**Model.** MobileNet v1 (width 0.5, 224 px, ImageNet weights) with a 100-unit head, the same shape Teachable Machine exports. The last two depthwise blocks were fine-tuned. 3.5 MB in TensorFlow.js; runs on the phone.

**Training data (2,613 train / 675 test images, real photos only).**

| Source | Used for | Images | Licence |
|---|---|---|---|
| Beverage Containers (Roboflow Universe, via github.com/DanishKhan-pixel/ai-beverage-detection-yolov8) | Coke cans/bottles we hand-picked, other drinks (cans, bottles, cups, glasses), background patches | 2,279 | CC BY 4.0 |
| Coca-Cola bottles, github.com/PiotrG1996/JetsonNano_ObjectDetection_YOLOv5 | Coke | 209 | GPL-3.0 repository |
| Coca-Cola vs Pepsi, github.com/vinommathewz/image_classification_tensorflow | Coke, other | 130 | no licence stated |
| TrashNet, github.com/garythung/trashnet | Nothing (paper, cardboard) | 300 | MIT |
| Grocery Store Dataset, github.com/marcusklasson/GroceryStoreDataset | Other (juice), nothing (fruit, vegetables) | 370 | MIT |

Detection boxes were cropped to square tiles. Coke cans inside the generic "tin can" class were picked by hand from a red-colour shortlist (`red_cands.json`, indices in `build_ds.py`).

**Evaluation.** 20% of *original photos* held out (augmented copies of one photo never span train and test).

| Class | Precision | Recall | Test images |
|---|---|---|---|
| Coke can or bottle | 0.83 | 0.80 | 79 |
| Other drink | 0.90 | 0.96 | 351 |
| Nothing | 1.00 | 0.91 | 245 |

Accuracy 0.92. Coke vs rest AUC 0.95.

**Known weakness.** Coke cans photographed in the wild: recall 0.46 on 26 held-out photos. Most Coke training photos are plastic bottles from one collection, so the model leans on that look. A larger MobileNet (width 1.0) did worse (0.12 on the same 26). The fix is data: 100+ phone photos per class from the team, in the way users will actually film.

**Licensing note.** Some sources are GPL or have no stated licence. Fine for a course prototype; a production model must be retrained on photos the company owns or licenses.

**Reproduce.**
```bash
cd drinknn/cnn
python3.12 -m venv .venv && . .venv/bin/activate
pip install tensorflow-cpu==2.20.0 tf-keras==2.20.1 pillow numpy h5py scikit-learn "setuptools<70"
pip install --no-deps tensorflowjs==4.22.0 tensorflow-hub
# clone the five sources into data_src/, unzip TrashNet into trash/, MobileNet weights into weights/ (see build_ds.py and train2.py)
python crop.py && python build_ds.py && python train2.py
python convert.py drinknn_cnn_ft.h5 ../../public/models/drinknn-cnn results.json
base64 -w0 ../../public/models/drinknn-cnn/group1-shard1of1.bin > ../../public/models/drinknn-cnn/weights.b64.txt   # the app reads this copy
```
`convert.py` needs two stub modules (`jax`, `tensorflow_decision_forests`) on `PYTHONPATH` because tensorflowjs imports them even for Keras models.
