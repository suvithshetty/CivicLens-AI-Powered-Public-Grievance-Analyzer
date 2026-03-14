"""
CivicLens - Predict civic issue category from an image using the trained model.
"""
import json
import os
import argparse

import numpy as np
import tensorflow as tf
from tensorflow import keras

# Must match train.py / Training.ipynb
IMG_SIZE = (224, 224)
DEFAULT_MODEL_DIR = os.path.join(os.path.dirname(__file__), "saved_model")
MODEL_FILE = "civiclens_classifier.keras"
CLASS_NAMES_FILE = "class_names.json"
PREPROCESS_FILE = "preprocess.json"


def load_model_and_labels(model_dir: str):
    """Load saved Keras model and class names."""
    model_path = os.path.join(model_dir, MODEL_FILE)
    labels_path = os.path.join(model_dir, CLASS_NAMES_FILE)
    if not os.path.isfile(model_path):
        raise FileNotFoundError(
            f"Model not found at {model_path}. Run train.py or Training.ipynb first."
        )
    if not os.path.isfile(labels_path):
        raise FileNotFoundError(f"Class names not found at {labels_path}.")
    model = keras.models.load_model(model_path)
    with open(labels_path, encoding="utf-8") as f:
        class_names = json.load(f)
    return model, class_names


def get_preprocess_type(model_dir: str) -> str:
    """Return 'rescale' if notebook model (1/255), else 'mobilenet_v2'."""
    path = os.path.join(model_dir, PREPROCESS_FILE)
    if not os.path.isfile(path):
        return "mobilenet_v2"
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    return data.get("type", "mobilenet_v2")


def preprocess_image(image_path: str, model_dir: str | None = None) -> np.ndarray:
    """Load and preprocess a single image for the model."""
    img = keras.utils.load_img(image_path, target_size=IMG_SIZE)
    arr = keras.utils.img_to_array(img)
    preprocess = get_preprocess_type(model_dir or DEFAULT_MODEL_DIR)
    if preprocess == "rescale":
        arr = arr / 255.0
    else:
        arr = keras.applications.mobilenet_v2.preprocess_input(arr)
    return np.expand_dims(arr, axis=0)


def predict_image(model, class_names, image_path: str, top_k: int = 3, model_dir: str | None = None):
    """
    Predict category for one image.
    Returns: list of (class_name, probability) for top_k.
    """
    x = preprocess_image(image_path, model_dir=model_dir)
    logits = model.predict(x, verbose=0)[0]
    indices = np.argsort(logits)[::-1][:top_k]
    return [(class_names[i], float(logits[i])) for i in indices]


def main():
    parser = argparse.ArgumentParser(description="Predict civic issue category from image")
    parser.add_argument("image", help="Path to image file (e.g. .jpg, .png)")
    parser.add_argument("--model-dir", default=DEFAULT_MODEL_DIR, help="Path to saved_model directory")
    parser.add_argument("--top", type=int, default=3, help="Number of top predictions to show")
    parser.add_argument("--json", action="store_true", help="Output only JSON (for backend integration)")
    args = parser.parse_args()

    if not os.path.isfile(args.image):
        if args.json:
            print(json.dumps({"error": f"Image not found: {args.image}"}))
        else:
            print(f"Error: Image not found: {args.image}")
        return 1

    model, class_names = load_model_and_labels(args.model_dir)
    predictions = predict_image(model, class_names, args.image, top_k=args.top, model_dir=args.model_dir)

    if args.json:
        out = {
            "image": args.image,
            "predicted_class": predictions[0][0],
            "confidence": predictions[0][1],
            "top_k": [{"class": c, "probability": p} for c, p in predictions],
        }
        print(json.dumps(out))
        return 0

    print(f"Image: {args.image}")
    print("Predictions:")
    for name, prob in predictions:
        print(f"  {name}: {prob:.2%}")
    return 0


if __name__ == "__main__":
    exit(main())
