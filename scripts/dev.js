/**
 * Start backend, wait for it to be ready, then start frontend with correct API URL.
 * Handles backend using an alternate port (3002, 3003...) when 3001 is in use.
 */
const path = require("path");
const fs = require("fs");
const http = require("http");
const { spawn } = require("child_process");

const root = path.resolve(__dirname, "..");
const devPortPath = path.join(root, "backend", ".dev-port");
const timeoutMs = 45000;
const pollMs = 500;

function checkHealth(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/api/health`, (res) => {
      let data = "";
      res.on("data", (ch) => (data += ch));
      res.on("end", () => resolve(res.statusCode === 200 && data.includes("ok")));
    });
    req.on("error", () => resolve(false));
    req.setTimeout(2000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

function waitForDevPort() {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      try {
        if (fs.existsSync(devPortPath)) {
          const raw = fs.readFileSync(devPortPath, "utf8").trim();
          const port = parseInt(raw, 10);
          if (port >= 3001 && port <= 3010) {
            checkHealth(port).then((ok) => {
              if (ok) return resolve(String(port));
              if (Date.now() - start > timeoutMs) return reject(new Error("Backend did not respond in time."));
              setTimeout(tick, pollMs);
            });
            return;
          }
        }
      } catch (_) {}
      if (Date.now() - start > timeoutMs) {
        return reject(new Error("Backend did not start in time. Check MongoDB and backend logs."));
      }
      setTimeout(tick, pollMs);
    };
    tick();
  });
}

function main() {
  // Remove stale port file so we only use the port from the backend we're about to start
  try {
    if (fs.existsSync(devPortPath)) fs.unlinkSync(devPortPath);
  } catch (_) {}

  const isWindows = process.platform === "win32";
  const backendCwd = path.join(root, "backend");
  const backend = spawn("node", ["server.js"],
    {
      cwd: backendCwd,
      stdio: ["ignore", "pipe", "pipe"],
      shell: false,
      env: process.env,
    }
  );
  backend.stdout?.on("data", (d) => process.stdout.write(d));
  backend.stderr?.on("data", (d) => process.stderr.write(d));
  backend.on("error", (err) => {
    console.error("Failed to start backend:", err.message);
    process.exit(1);
  });
  backend.on("exit", (code) => {
    if (code !== 0 && code !== null) {
      console.error("Backend exited with code", code);
    }
  });

  waitForDevPort()
    .then((port) => {
      const backendUrl = `http://localhost:${port}`;
      console.log(`Backend ready at ${backendUrl}. Starting frontend with VITE_BACKEND_URL=${backendUrl}`);
      const frontend = spawn(
        isWindows ? "npm.cmd" : "npm",
        ["run", "dev", "--prefix", "frontend", "--", "--port", "5173"],
        {
          cwd: root,
          stdio: "inherit",
          shell: isWindows,
          env: { ...process.env, VITE_BACKEND_URL: backendUrl },
        }
      );
      frontend.on("exit", (code) => {
        backend.kill();
        process.exit(code ?? 0);
      });
      process.on("SIGINT", () => {
        backend.kill();
        frontend.kill();
        process.exit(0);
      });
      process.on("SIGTERM", () => {
        backend.kill();
        frontend.kill();
        process.exit(0);
      });
    })
    .catch((err) => {
      console.error(err.message);
      backend.kill();
      process.exit(1);
    });
}

main();
