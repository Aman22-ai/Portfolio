const { spawn } = require("child_process");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");

const backend = spawn(process.execPath, [path.join(rootDir, "server", "index.js")], {
  cwd: rootDir,
  stdio: "inherit",
});

const reactScriptsBin = path.join(
  rootDir,
  "node_modules",
  "react-scripts",
  "bin",
  "react-scripts.js"
);

const frontend = spawn(process.execPath, [reactScriptsBin, "start"], {
  cwd: rootDir,
  stdio: "inherit",
  env: { ...process.env },
});

function shutdown(code = 0) {
  if (!backend.killed) backend.kill();
  if (!frontend.killed) frontend.kill();
  process.exit(code);
}

backend.on("exit", (code) => {
  if (code && code !== 0) {
    console.error(`Backend exited with code ${code}`);
  }
});

frontend.on("exit", (code) => {
  shutdown(code || 0);
});

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
