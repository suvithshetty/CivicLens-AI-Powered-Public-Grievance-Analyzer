"""
CivicLens - Train image classification model on civic issue dataset.
Uses transfer learning (MobileNetV2) for category prediction.
"""
import json
import os
import argparse

import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers

# Default paths relative to project root
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_DATA_DIR = os.path.join(PROJECT_ROOT, "civic-issue-dataset", "images")
DEFAULT_MODEL_DIR = os.path.join(os.path.dirname(__file__), "saved_model")
IMG_SIZE = (224, 224)
BATCH_SIZE = 32
SEED = 42


def get_data_dirs(data_dir: str):
    """Prefer images_resized if present and has same structure, else use images."""
    base = os.path.dirname(data_dir)
    resized = os.path.join(base, "images_resized")
    if os.path.isdir(resized):
        subdirs = [d for d in os.listdir(resized) if os.path.isdir(os.path.join(resized, d))]
        if subdirs:
            return resized
    return data_dir


def build_model(num_classes: int):
    """Build MobileNetV2-based classifier."""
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


def main():
    parser = argparse.ArgumentParser(description="Train CivicLens issue classifier")
    parser.add_argument("--data-dir", default=DEFAULT_DATA_DIR, help="Path to images (folder per class)")
    parser.add_argument("--model-dir", default=DEFAULT_MODEL_DIR, help="Where to save the model")
    parser.add_argument("--epochs", type=int, default=15, help="Training epochs")
    parser.add_argument("--val-split", type=float, default=0.2, help="Validation split (0-1)")
    parser.add_argument("--batch-size", type=int, default=BATCH_SIZE)
    args = parser.parse_args()

    data_dir = get_data_dirs(args.data_dir)
    if not os.path.isdir(data_dir):
        raise FileNotFoundError(f"Data directory not found: {data_dir}")

    # Load datasets from folder structure (class = subfolder name)
    train_ds = tf.keras.utils.image_dataset_from_directory(
        data_dir,
        validation_split=args.val_split,
        subset="training",
        seed=SEED,
        image_size=IMG_SIZE,
        batch_size=args.batch_size,
        label_mode="categorical",
    )
    val_ds = tf.keras.utils.image_dataset_from_directory(
        data_dir,
        validation_split=args.val_split,
        subset="validation",
        seed=SEED,
        image_size=IMG_SIZE,
        batch_size=args.batch_size,
        label_mode="categorical",
    )

    class_names = sorted([d for d in os.listdir(data_dir) if os.path.isdir(os.path.join(data_dir, d))])

    # Optional: cache and prefetch for speed
    train_ds = train_ds.cache().prefetch(tf.data.AUTOTUNE)
    val_ds = val_ds.cache().prefetch(tf.data.AUTOTUNE)
    num_classes = len(class_names)

    # Save label map for prediction script
    os.makedirs(args.model_dir, exist_ok=True)
    label_path = os.path.join(args.model_dir, "class_names.json")
    with open(label_path, "w") as f:
        json.dump(class_names, f, indent=2)
    print(f"Classes: {class_names}")

    model = build_model(num_classes)
    model.compile(
        optimizer=keras.optimizers.Adam(1e-3),
        loss="categorical_crossentropy",
        metrics=["accuracy"],
    )

    print("Training...")
    history = model.fit(train_ds, validation_data=val_ds, epochs=args.epochs)

    # Save full model
    model_path = os.path.join(args.model_dir, "civiclens_classifier.keras")
    model.save(model_path)
    print(f"Model saved to {model_path}")
    print(f"Label map saved to {label_path}")
    return 0


if __name__ == "__main__":
    exit(main())
