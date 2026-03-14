# CivicLens ML – Train & Predict

This folder contains scripts to **train** an image classification model on the civic issue dataset and **predict** the issue category from new images (e.g. user-uploaded evidence).

## Dataset

- **Path:** `../civic-issue-dataset/images/` (or `images_resized/` if present)
- **Structure:** One subfolder per class; images inside each folder.
- **Classes:** `garbage`, `open_manhole`, `potholes`, `road_normal`, `streetlight_bad`, `streetlight_good`

You can map these to your app categories, for example:

| Model class       | CivicLens category (example) |
|-------------------|------------------------------|
| garbage           | Sanitation                   |
| open_manhole      | Infrastructure               |
| potholes          | Roads                        |
| road_normal       | No issue / Normal            |
| streetlight_bad   | Streetlight                  |
| streetlight_good  | No issue / Normal            |

## Setup

```bash
cd ml
pip install -r requirements.txt
```

## Train from folder (image categories)

```bash
python train.py
```

Options:

- `--data-dir` – Path to `images` (or `images_resized`) folder (default: `../civic-issue-dataset/images`)
- `--model-dir` – Where to save the model (default: `./saved_model`)
- `--epochs` – Number of epochs (default: 15)
- `--val-split` – Validation split 0–1 (default: 0.2)
- `--batch-size` – Batch size (default: 32)

Example:

```bash
python train.py --epochs 20 --batch-size 16
```

## Train from CSV (image + text, severity)

Train **image** and **text** models using `civic_issues_with_severity-1.csv` (columns: `image_path`, `filename`, `category`, `severity_score`, `severity_level`, `relative_path`). Text is synthesized from category + severity for the text model.

```bash
python train_from_csv.py
```

- **Text only (no TensorFlow):** `python train_from_csv.py --train-text --sklearn-text`
- **Text + image:** Ensure images are under `--image-base` (e.g. Kaggle dataset with `validate/Domestic_trash/...`). Then run `python train_from_csv.py --train-image --train-text`
- **Image base:** If your CSV `relative_path` is like `validate/Domestic_trash/xxx.jpg`, set `--image-base` to the folder that contains `validate/`.

Options:

- `--csv` – Path to CSV (default: `../civic-issue-dataset/civic_issues_with_severity-1.csv`)
- `--image-base` – Base directory for resolving image paths (default: `../civic-issue-dataset`)
- `--model-dir` – Where to save models (default: `./saved_model`)
- `--train-text` – Train text model (synthetic text → severity_level)
- `--train-image` – Train image model (requires images under `--image-base`)
- `--sklearn-text` – Use sklearn (TfidfVectorizer + LogisticRegression) for text instead of Keras (avoids TensorFlow if it crashes on your system)
- `--epochs`, `--batch-size`, `--val-split`

Outputs:

- `saved_model/text_severity.keras` or `saved_model/text_severity_sklearn.joblib` – Text → severity
- `saved_model/image_severity.keras` – Image → severity (if `--train-image` and images found)
- `saved_model/severity_levels.json` – `["Low", "Medium", "High"]`

Predict severity from text and/or image:

```bash
python predict_severity.py --text "pothole broken road dangerous"
python predict_severity.py --image path/to/photo.jpg
python predict_severity.py --text "garbage overflow" --image path/to/photo.jpg --json
```

---

After training (folder-based), you will have:

- `saved_model/civiclens_classifier.keras` – Trained model
- `saved_model/class_names.json` – List of class names (order = model output index)

## Predict from an image

```bash
python predict.py path/to/image.jpg
```

Options:

- `--model-dir` – Path to `saved_model` (default: `./saved_model`)
- `--top` – Number of top predictions to show (default: 3)

Example:

```bash
python predict.py "../civic-issue-dataset/images/potholes/1.jpg" --top 5
```

## Prediction API (Flask)

Run a small HTTP server that loads the model once and exposes `POST /predict`:

```bash
pip install flask   # if not already installed
python server.py
```

- **Port:** 5000 (override with `PORT=8080 python server.py`)
- **Health:** `GET http://localhost:5000/health`
- **Predict:** `POST http://localhost:5000/predict` with form field `image` (file). Optional query: `?top_k=5`

Example with curl:

```bash
curl -X POST -F "image=@path/to/photo.jpg" http://localhost:5000/predict
```

Response: `{ "predicted_class": "potholes", "confidence": 0.92, "top_k": [...] }`

## Using predictions in your MERN app

### Option 1: Node helper (no extra server)

From your Express backend, after Multer has saved the uploaded file:

```js
const { predictFromFile } = require("./ml/predictHelper.js");

// Inside your report-creation route, after multer has saved the file:
const result = await predictFromFile(req.file.path, { topK: 3 });
// result.predicted_class, result.confidence, result.top_k
// Map result.predicted_class to your schema (e.g. "potholes" → "Roads")
```

Ensure `python` is on PATH (or set `PYTHON_CMD=py` on Windows). The helper runs `predict.py` and parses JSON.

### Option 2: Call the Flask API

Run `python ml/server.py` alongside your app, then from Express:

```js
const { predictFromApi } = require("./ml/predictHelper.js");
const result = await predictFromApi(req.file.path, "http://localhost:5000");
```

Or from the frontend or any HTTP client: `POST /predict` with the image file in form field `image`.
