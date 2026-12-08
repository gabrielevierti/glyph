import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

/**
 * Demo and preview build. The library is built separately — see
 * vite.lib.config.ts.
 *
 * The alias is for `examples/`: they import the package by its name, as a
 * project of your own would, and inside this repository that name means the
 * source next door.
 */
export default defineConfig({
  server: { host: true, port: 5173, cors: true },
  resolve: {
    alias: [{ find: /^@gabrielevierti\/glyph$/, replacement: fileURLToPath(new URL("./src/glyph/index.ts", import.meta.url)) }]
  },
  build: { target: "es2022", outDir: "dist" }
});
