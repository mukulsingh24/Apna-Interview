import { copyFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Serve the runtime matching the installed MediaPipe package from our own origin.
mkdirSync("public/vision", { recursive: true });
for (const extension of ["js", "wasm"]) {
  const name = "vision_wasm_internal." + extension;
  copyFileSync(fileURLToPath(import.meta.resolve("@mediapipe/tasks-vision/" + name)), "public/vision/" + name);
}
