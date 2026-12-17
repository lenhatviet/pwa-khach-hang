import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const certDir = path.resolve(here, "../certs");
const certPath = path.join(certDir, "cert.pem");
const keyPath = path.join(certDir, "key.pem");
const hasCert = fs.existsSync(certPath);
const hasKey = fs.existsSync(keyPath);
if (hasCert !== hasKey) {
  throw new Error("Cần có cả certs/cert.pem và certs/key.pem để bật HTTPS local, hoặc bỏ cả hai.");
}
const https = hasCert ? { cert:fs.readFileSync(certPath), key:fs.readFileSync(keyPath) } : undefined;

export default defineConfig({
  plugins:[react()],
  server:{
    port:5173,
    host:"0.0.0.0",
    https
  }
});