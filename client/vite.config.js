import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [tailwindcss()],
    server: {
      proxy: { "/api": env.API_PROXY_TARGET || "http://127.0.0.1:3000" },
    },
  };
});
