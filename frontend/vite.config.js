import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: '/otms/',
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "https://otms-oyrt.onrender.com",
        changeOrigin: true,
      },
    },
  },
});
