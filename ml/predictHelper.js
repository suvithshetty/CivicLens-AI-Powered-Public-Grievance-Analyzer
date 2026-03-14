/**
 * CivicLens ML - Node.js helper to get category prediction from the Python model.
 * Use from Express after Multer saves the file: predictFromFile(path).
 * Optional: call the Flask predict API with predictFromApi(filePath, apiUrl).
 */

const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const ML_DIR = path.resolve(__dirname);
const PYTHON = process.env.PYTHON_CMD || "python";
const PREDICT_SCRIPT = path.join(ML_DIR, "predict.py");
const MODEL_DIR = path.join(ML_DIR, "saved_model");

/**
 * Run Python predict.py <imagePath> --json and return parsed result.
 * @param {string} imagePath - Absolute or relative path to image (e.g. after Multer upload)
 * @param {{ topK?: number }} [options] - Optional: topK (default 3)
 * @returns {Promise<{ predicted_class: string, confidence: number, top_k: Array<{class:string, probability:number}> }>}
 */
function predictFromFile(imagePath, options = {}) {
  const topK = options.topK ?? 3;
  const absolutePath = path.isAbsolute(imagePath) ? imagePath : path.resolve(imagePath);

  return new Promise((resolve, reject) => {
    if (!fs.existsSync(absolutePath)) {
      return reject(new Error(`Image not found: ${absolutePath}`));
    }

    const proc = spawn(PYTHON, [PREDICT_SCRIPT, absolutePath, "--json", "--top", String(topK)], {
      cwd: ML_DIR,
      env: { ...process.env },
      shell: true,
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (d) => { stdout += d; });
    proc.stderr.on("data", (d) => { stderr += d; });

    proc.on("close", (code) => {
      try {
        const out = JSON.parse(stdout.trim());
        if (out.error) {
          return reject(new Error(out.error));
        }
        resolve(out);
      } catch (e) {
        reject(new Error(stderr || stdout || e.message));
      }
    });

    proc.on("error", (err) => reject(err));
  });
}

/**
 * Call the Flask predict API (when server.py is running).
 * Requires Node 18+ (fetch) or a fetch polyfill.
 * @param {string} imagePath - Path to image file
 * @param {string} [apiUrl] - Base URL, e.g. http://localhost:5000
 * @returns {Promise<{ predicted_class: string, confidence: number, top_k: Array }>}
 */
async function predictFromApi(imagePath, apiUrl = "http://localhost:5000") {
  const absolutePath = path.isAbsolute(imagePath) ? imagePath : path.resolve(imagePath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Image not found: ${absolutePath}`);
  }

  const blob = new Blob([fs.readFileSync(absolutePath)]);
  const formData = new FormData();
  formData.append("image", blob, path.basename(absolutePath));

  const res = await fetch(`${apiUrl.replace(/\/$/, "")}/predict`, {
    method: "POST",
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || res.statusText);
  }
  return data;
}

module.exports = {
  predictFromFile,
  predictFromApi,
  MODEL_DIR,
};
