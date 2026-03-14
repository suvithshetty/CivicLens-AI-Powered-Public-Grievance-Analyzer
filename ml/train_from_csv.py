"""
CivicLens - Train image + text models from civic_issues_with_severity CSV.
Uses: image_path/category/severity_level from CSV.
- Image model: CNN (MobileNetV2) predicts severity_level (Low/Medium/High).
- Text model: synthetic text from category + severity; predicts severity_level for use with user title+description.
TensorFlow is imported only when training image or Keras text model (not for --sklearn-text).
"""
import csv
import json
import os
import argparse

import numpy as np

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_CSV = os.path.join(PROJECT_ROOT, "civic-issue-dataset", "civic_issues_with_severity-1.csv")
DEFAULT_IMAGE_BASE = os.path.join(PROJECT_ROOT, "civic-issue-dataset")
DEFAULT_MODEL_DIR = os.path.join(os.path.dirname(__file__), "saved_model")
IMG_SIZE = (224, 224)
BATCH_SIZE = 32
SEED = 42
MAX_TEXT_LEN = 200
VOCAB_SIZE = 5000
EMBED_DIM = 64

# Map CSV category to descriptive words (for synthetic text and optional category prediction)
CATEGORY_TO_WORDS = {
    "Domestic_trash": "domestic trash garbage waste litter sanitation",
    "Infrastructure_Damage_Concrete": "infrastructure damage concrete broken collapse",
    "Vandalism_Graffiti": "vandalism graffiti defaced wall",
    "Parking_Issues_Illegal_Parking": "parking illegal vehicle blocked",
    "Road_Issues_Damaged_Sign": "road sign damaged traffic",
    "Road_Issues_Pothole": "road pothole broken surface hazard",
}
SEVERITY_LEVELS = ["Low", "Medium", "High"]


def load_csv(csv_path: str):
    """Load CSV and return list of dicts with image_path resolved relative to image_base."""
    rows = []
    with open(csv_path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            rows.append(row)
    return rows


def resolve_image_path(row: dict, image_base: str) -> str | None:
    """Get absolute image path. Tries relative_path then filename search under image_base."""
    rel = (row.get("relative_path") or "").strip()
    if rel:
        path = os.path.join(image_base, rel)
        if os.path.isfile(path):
            return path
    fn = (row.get("filename") or "").strip()
    if not fn:
        return None
    for root, _, files in os.walk(image_base):
        if fn in files:
            return os.path.join(root, fn)
    return None


def synthetic_text(row: dict) -> str:
    """Build synthetic text from category + severity for text model training."""
    cat = (row.get("category") or "").strip()
    severity = (row.get("severity_level") or "Medium").strip()
    words = CATEGORY_TO_WORDS.get(cat, cat.replace("_", " ").lower())
    return f"{words} {severity.lower()} severity".strip()


def build_image_model(num_classes: int = 3):
    """Image model: MobileNetV2 -> severity_level (Low/Medium/High)."""
    from tensorflow import keras
    from tensorflow.keras import layers
    base = keras.applications.MobileNetV2(
        input_shape=(*IMG_SIZE, 3),
        include_top=False,
        weights="imagenet",
        pooling="avg",
    )
    base.trainable = False
    inputs = keras.Input(shape=(*IMG_SIZE, 3))
    x = keras.applications.mobilenet_v2.preprocess_input(inputs)
    x = base(x)
    x = layers.Dropout(0.3)(x)
    outputs = layers.Dense(num_classes, activation="softmax")(x)
    return keras.Model(inputs, outputs)


def build_text_model(vocab_size: int, seq_len: int, num_classes: int = 3):
    """Text model: vectorize -> embed -> dense -> severity_level."""
    import tensorflow as tf
    from tensorflow import keras
    from tensorflow.keras import layers
    inputs = keras.Input(shape=(1,), dtype=tf.string)
    x = layers.TextVectorization(
        max_tokens=vocab_size,
        output_sequence_length=seq_len,
        standardize="lower_and_strip_punctuation",
    )(inputs)
    x = layers.Embedding(vocab_size + 1, EMBED_DIM)(x)
    x = layers.GlobalAveragePooling1D()(x)
    x = layers.Dropout(0.3)(x)
    outputs = layers.Dense(num_classes, activation="softmax")(x)
    return keras.Model(inputs, outputs)


def main():
    parser = argparse.ArgumentParser(description="Train from civic_issues_with_severity CSV (image + text)")
    parser.add_argument("--csv", default=DEFAULT_CSV, help="Path to civic_issues_with_severity CSV")
    parser.add_argument("--image-base", default=DEFAULT_IMAGE_BASE, help="Base dir for images (relative_path or search by filename)")
    parser.add_argument("--model-dir", default=DEFAULT_MODEL_DIR, help="Where to save models")
    parser.add_argument("--epochs", type=int, default=10)
    parser.add_argument("--batch-size", type=int, default=BATCH_SIZE)
    parser.add_argument("--val-split", type=float, default=0.2)
    parser.add_argument("--train-image", action="store_true", help="Train image model (requires images under --image-base)")
    parser.add_argument("--train-text", action="store_true", help="Train text model (always uses CSV)")
    parser.add_argument("--sklearn-text", action="store_true", help="Use sklearn for text model (avoids TensorFlow if it crashes)")
    args = parser.parse_args()

    if not args.train_image and not args.train_text:
        args.train_image = True
        args.train_text = True

    if not os.path.isfile(args.csv):
        raise FileNotFoundError(f"CSV not found: {args.csv}")
    rows = load_csv(args.csv)
    if not rows:
        raise ValueError("CSV is empty")

    # Severity level -> index
    severity_to_idx = {s: i for i, s in enumerate(SEVERITY_LEVELS)}
    num_severity = len(SEVERITY_LEVELS)

    # Resolve image paths and build text
    image_paths = []
    severity_indices = []
    texts = []
    for row in rows:
        sev = (row.get("severity_level") or "Medium").strip()
        if sev not in severity_to_idx:
            continue
        idx = severity_to_idx[sev]
        severity_indices.append(idx)
        texts.append(synthetic_text(row))
        if args.train_image:
            path = resolve_image_path(row, args.image_base)
            if path:
                image_paths.append(path)
            else:
                image_paths.append(None)
        else:
            image_paths.append(None)

    # Filter to rows that have at least text (and optionally image)
    if args.train_image:
        valid = [i for i in range(len(rows)) if image_paths[i] is not None]
        if not valid:
            print("No images found under --image-base. Training text model only.")
            args.train_image = False
            valid = list(range(len(rows)))
            image_paths = []
        else:
            image_paths = [image_paths[i] for i in valid]
    else:
        valid = list(range(len(rows)))
        image_paths = []

    severity_indices = [severity_indices[i] for i in valid]
    texts = [texts[i] for i in valid]

    X_text = np.array(texts, dtype=object)
    y_severity = np.array(severity_indices, dtype=np.int32)

    # Train/test split (same for both modalities)
    n = len(y_severity)
    indices = np.arange(n)
    np.random.seed(SEED)
    np.random.shuffle(indices)
    split = int(n * (1 - args.val_split))
    train_idx, val_idx = indices[:split], indices[split:]
    y_train_sev = y_severity[train_idx]
    y_val_sev = y_severity[val_idx]
    X_text_train, X_text_val = X_text[train_idx], X_text[val_idx]

    os.makedirs(args.model_dir, exist_ok=True)

    # Save severity_levels.json once (used by both models)
    with open(os.path.join(args.model_dir, "severity_levels.json"), "w") as f:
        json.dump(SEVERITY_LEVELS, f, indent=2)

    # ---- Text model (always train from CSV) ----
    if args.train_text:
        print("Training text model (synthetic text -> severity_level)...")
        use_sklearn = getattr(args, "sklearn_text", False)
        if use_sklearn:
            from sklearn.feature_extraction.text import TfidfVectorizer
            from sklearn.linear_model import LogisticRegression
            from sklearn.pipeline import Pipeline
            import joblib
            pipe = Pipeline([
                ("tfidf", TfidfVectorizer(max_features=2000, ngram_range=(1, 2))),
                ("clf", LogisticRegression(max_iter=500)),
            ])
            pipe.fit(X_text_train.tolist(), y_train_sev)
            text_model_path = os.path.join(args.model_dir, "text_severity_sklearn.joblib")
            joblib.dump(pipe, text_model_path)
            print(f"Sklearn text model saved to {text_model_path}")
        else:
            try:
                text_model = build_text_model(VOCAB_SIZE, MAX_TEXT_LEN, num_severity)
                text_model.layers[1].adapt(X_text_train)
                text_model.compile(
                    optimizer=keras.optimizers.Adam(1e-3),
                    loss="sparse_categorical_crossentropy",
                    metrics=["accuracy"],
                )
                text_model.fit(
                    X_text_train, y_train_sev,
                    validation_data=(X_text_val, y_val_sev),
                    epochs=args.epochs,
                    batch_size=args.batch_size,
                )
                text_model_path = os.path.join(args.model_dir, "text_severity.keras")
                text_model.save(text_model_path)
                print(f"Text model saved to {text_model_path}")
            except Exception as e:
                print("Keras text model failed, using sklearn fallback:", e)
                from sklearn.feature_extraction.text import TfidfVectorizer
                from sklearn.linear_model import LogisticRegression
                from sklearn.pipeline import Pipeline
                import joblib
                pipe = Pipeline([
                    ("tfidf", TfidfVectorizer(max_features=2000, ngram_range=(1, 2))),
                    ("clf", LogisticRegression(max_iter=500)),
                ])
                pipe.fit(X_text_train.tolist(), y_train_sev)
                text_model_path = os.path.join(args.model_dir, "text_severity_sklearn.joblib")
                joblib.dump(pipe, text_model_path)
                print(f"Sklearn text model saved to {text_model_path}")

    # ---- Image model (if images available) ----
    if args.train_image and image_paths:
        train_img_paths = [image_paths[i] for i in train_idx]
        val_img_paths = [image_paths[i] for i in val_idx]
        y_train_img = y_train_sev
        y_val_img = y_val_sev

        import tensorflow as tf
        from tensorflow import keras

        def load_and_preprocess(path_str: str) -> np.ndarray:
            img = keras.utils.load_img(path_str, target_size=IMG_SIZE)
            arr = keras.utils.img_to_array(img)
            return keras.applications.mobilenet_v2.preprocess_input(arr)

        def ds_from_paths(paths, labels):
            def gen():
                for p, lb in zip(paths, labels):
                    try:
                        x = load_and_preprocess(p)
                        yield x, lb
                    except Exception:
                        continue
            return tf.data.Dataset.from_generator(
                gen,
                output_signature=(
                    tf.TensorSpec(shape=(*IMG_SIZE, 3), dtype=tf.float32),
                    tf.TensorSpec(shape=(), dtype=tf.int32),
                ),
            ).batch(args.batch_size).prefetch(tf.data.AUTOTUNE)

        train_ds = ds_from_paths(train_img_paths, y_train_img)
        val_ds = ds_from_paths(val_img_paths, y_val_img)

        from tensorflow import keras
        print("Training image model (image -> severity_level)...")
        img_model = build_image_model(num_severity)
        img_model.compile(
            optimizer=keras.optimizers.Adam(1e-3),
            loss="sparse_categorical_crossentropy",
            metrics=["accuracy"],
        )
        img_model.fit(train_ds, validation_data=val_ds, epochs=args.epochs)
        img_model_path = os.path.join(args.model_dir, "image_severity.keras")
        img_model.save(img_model_path)
        with open(os.path.join(args.model_dir, "severity_levels.json"), "w") as f:
            json.dump(SEVERITY_LEVELS, f, indent=2)
        print(f"Image model saved to {img_model_path}")

    print("Done.")
    return 0


if __name__ == "__main__":
    exit(main())
