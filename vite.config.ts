import { defineConfig } from "vite";
import vitePluginString from "vite-plugin-string";

export default defineConfig({
  server: {
    port: 5500,
    https: {
      key: "./.vscode/https/app-privateKey.key",
      cert: "./.vscode/https/app.crt",
    },
  },
  plugins: [vitePluginString()],
});
