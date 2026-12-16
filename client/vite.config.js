import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";

const DEFAULT_API_TARGET = "http://127.0.0.1:3000";

export default defineConfig(({ command, mode }) => {
  if (command === "build") {
    return { plugins: [tailwindcss()], envDir: false };
  }

  const { API_PROXY_TARGET } = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [tailwindcss()],
    server: {
      proxy: {
        "/api": API_PROXY_TARGET || DEFAULT_API_TARGET,
      },
    },
  };
});
