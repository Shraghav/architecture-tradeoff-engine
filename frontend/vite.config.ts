import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      {
        find: "@/components/ai-elements",
        replacement: path.resolve(import.meta.dirname, "./src/external-ui/ai-elements"),
      },
      {
        find: "@/components/ui",
        replacement: path.resolve(import.meta.dirname, "./src/external-ui/ui"),
      },
      {
        find: "@",
        replacement: path.resolve(import.meta.dirname, "./src"),
      },
    ],
  },
});
