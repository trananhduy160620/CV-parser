import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
    plugins: [react(), tailwindcss()],
    server: {
        port: 5173,
        strictPort: true,
        // The browser only talks to one address, so the session cookie is never a third-party one.
        proxy: { "/api": process.env.API_URL ?? "http://localhost:4000" },
    },
    test: { include: ["tests/**/*.test.{ts,tsx}"], environment: "jsdom" },
});
