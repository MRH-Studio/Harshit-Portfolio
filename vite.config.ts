import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { readdirSync, readFileSync } from "node:fs";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    {
      name: "resume-pdf-resources",
      generateBundle() {
        for (const dir of ["cmaps", "standard_fonts", "wasm"]) {
          const root = path.resolve("node_modules/pdfjs-dist", dir);
          for (const file of readdirSync(root, { withFileTypes: true })) {
            if (file.isFile())
              this.emitFile({
                type: "asset",
                fileName: "assets/pdf-viewer/" + dir + "/" + file.name,
                source: readFileSync(path.join(root, file.name)),
              });
          }
        }
      },
    },
    react(),
    mode === "development" && componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
