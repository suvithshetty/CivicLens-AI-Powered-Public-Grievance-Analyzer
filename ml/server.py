"""
CivicLens ML - Flask API for image category prediction.
Run with: python server.py
POST /predict with multipart/form-data field "image" (file).
"""
import os
import tempfile

from flask import Flask, request, jsonify

from predict import load_model_and_labels, predict_image, DEFAULT_MODEL_DIR

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024  # 16 MB

# Load model once at startup
MODEL_DIR = os.environ.get("CIVICLENS_MODEL_DIR", DEFAULT_MODEL_DIR)
model, class_names = None, None


@app.before_request
def ensure_model_loaded():
    global model, class_names
    if model is None:
        try:
            model, class_names = load_model_and_labels(MODEL_DIR)
        except FileNotFoundError as e:
            return jsonify({"error": str(e)}), 503


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "model_loaded": model is not None})


@app.route("/predict", methods=["POST"])
def predict():
    if "image" not in request.files and not request.files.get("image"):
        return jsonify({"error": "No image file; use form field 'image'"}), 400
    file = request.files.get("image")
    if not file or file.filename == "":
        return jsonify({"error": "Empty or missing image"}), 400
    allowed = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in allowed:
        return jsonify({"error": f"Unsupported format. Use: {allowed}"}), 400

    top_k = min(max(int(request.args.get("top_k", 3)), 1), len(class_names))
    path = None
    try:
        fd, path = tempfile.mkstemp(suffix=ext)
        os.close(fd)
        file.save(path)
        predictions = predict_image(model, class_names, path, top_k=top_k)
        return jsonify({
            "predicted_class": predictions[0][0],
            "confidence": predictions[0][1],
            "top_k": [{"class": c, "probability": p} for c, p in predictions],
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        if path and os.path.isfile(path):
            try:
                os.unlink(path)
            except OSError:
                pass


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)
