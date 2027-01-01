import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { fontNotice } from "./scripts/font-notice.mjs";

export default defineConfig(({ mode }) => {
  // PORT=3000 npm run dev, or a line PORT=3000 in a file named .env.local.
  const port = Number(loadEnv(mode, import.meta.dirname, "PORT").PORT) || 5173;
  return {
    // Relative addresses work at the root of a domain and in any folder of one.
    base: "./",
    plugins: [
      react(),
      {
        name: "font-notice",
        generateBundle() {
          this.emitFile({ type: "asset", fileName: "font-licences.txt", source: fontNotice });
        },
      },
    ],
    server: {
      host: "localhost",
      port,
      // Browsers keep a separate draft for each port, so never move to another quietly.
      strictPort: true,
      open: true,
      watch: { ignored: ["**/NiGute.html"] },
    },
    // NiGute.html is a finished build, not a second entry point.
    optimizeDeps: { entries: ["index.html"] },
  };
});
