import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: '/otms/',
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "https://otms-g0wy.onrender.com",
        changeOrigin: true,
      },
    },
  },
});
