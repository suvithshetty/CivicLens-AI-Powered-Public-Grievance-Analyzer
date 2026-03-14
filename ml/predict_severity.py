"""
CivicLens - Predict severity (Low/Medium/High) from text and optionally image.
Uses models trained by train_from_csv.py from civic_issues_with_severity CSV.
"""
import json
import os
import argparse

DEFAULT_MODEL_DIR = os.path.join(os.path.dirname(__file__), "saved_model")
SEVERITY_LEVELS_FILE = "severity_levels.json"


def load_severity_levels(model_dir: str) -> list:
    path = os.path.join(model_dir, SEVERITY_LEVELS_FILE)
    if not os.path.isfile(path):
        return ["Low", "Medium", "High"]
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def predict_text_severity(text: str, model_dir: str) -> dict:
    """Predict severity from text using Keras or sklearn model."""
    levels = load_severity_levels(model_dir)
    # Try Keras text model
    keras_path = os.path.join(model_dir, "text_severity.keras")
    if os.path.isfile(keras_path):
        import numpy as np
        from tensorflow import keras
        model = keras.models.load_model(keras_path)
        X = np.array([text], dtype=object)
        probs = model.predict(X, verbose=0)[0]
        idx = int(probs.argmax())
        return {
            "severity_level": levels[idx],
            "severity_score": float(probs[idx]),
            "probabilities": {levels[i]: float(probs[i]) for i in range(len(levels))},
        }
    # Fallback: sklearn joblib
    joblib_path = os.path.join(model_dir, "text_severity_sklearn.joblib")
    if os.path.isfile(joblib_path):
        import joblib
        pipe = joblib.load(joblib_path)
        probs = pipe.predict_proba([text])[0]
        idx = int(probs.argmax())
        return {
            "severity_level": levels[idx],
            "severity_score": float(probs[idx]),
            "probabilities": {levels[i]: float(probs[i]) for i in range(len(levels))},
        }
    raise FileNotFoundError(
        f"No text severity model found in {model_dir}. Run train_from_csv.py --train-text (and optionally --sklearn-text)."
    )


def predict_image_severity(image_path: str, model_dir: str) -> dict:
    """Predict severity from image using image_severity.keras."""
    from tensorflow import keras
    import numpy as np
    levels = load_severity_levels(model_dir)
    model_path = os.path.join(model_dir, "image_severity.keras")
    if not os.path.isfile(model_path):
        raise FileNotFoundError(f"Image severity model not found: {model_path}")
    if not os.path.isfile(image_path):
        raise FileNotFoundError(f"Image not found: {image_path}")
    model = keras.models.load_model(model_path)
    img = keras.utils.load_img(image_path, target_size=(224, 224))
    arr = keras.utils.img_to_array(img)
    x = keras.applications.mobilenet_v2.preprocess_input(np.expand_dims(arr, axis=0))
    probs = model.predict(x, verbose=0)[0]
    idx = int(probs.argmax())
    return {
        "severity_level": levels[idx],
        "severity_score": float(probs[idx]),
        "probabilities": {levels[i]: float(probs[i]) for i in range(len(levels))},
    }


def main():
    parser = argparse.ArgumentParser(description="Predict severity from text and/or image")
    parser.add_argument("--text", type=str, help="Text (title + description) for severity")
    parser.add_argument("--image", type=str, help="Path to image file")
    parser.add_argument("--model-dir", default=DEFAULT_MODEL_DIR)
    parser.add_argument("--json", action="store_true", help="Output JSON only")
    args = parser.parse_args()

    result = {}
    if args.text:
        result["text"] = predict_text_severity(args.text.strip(), args.model_dir)
    if args.image:
        result["image"] = predict_image_severity(args.image, args.model_dir)

    if not result:
        parser.error("Provide at least --text or --image")
        return 1

    # Fused severity if both present (average score, then map to level)
    if "text" in result and "image" in result:
        t = result["text"]
        i = result["image"]
        levels = load_severity_levels(args.model_dir)
        level_to_idx = {s: j for j, s in enumerate(levels)}
        combined = 0.5 * t["severity_score"] + 0.5 * i["severity_score"]
        # Map combined score to level by threshold (e.g. <0.33 Low, <0.66 Medium, else High)
        n = len(levels)
        idx = min(int(combined * n), n - 1) if combined < 1.0 else n - 1
        result["fused"] = {
            "severity_level": levels[idx],
            "severity_score": combined,
            "weights": "0.5*text + 0.5*image",
        }

    if args.json:
        print(json.dumps(result))
    else:
        for k, v in result.items():
            print(f"{k}: {v}")
    return 0


if __name__ == "__main__":
    exit(main())
