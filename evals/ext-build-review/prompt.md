---
max_turns: 12
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill]
tags: [ct-extension]
---
Is this production-ready for a ChurchTools extension? vite.config.ts: `export default defineConfig({ base: "/", build: { rollupOptions: { output: { manualChunks: { vue: ["vue"] } } } } })`. main.ts: `const baseUrl = window.settings?.base_url ?? import.meta.env.VITE_BASE_URL; client.setBaseUrl(baseUrl); if (import.meta.env.VITE_PASSWORD) await client.post("/login", { username: import.meta.env.VITE_USERNAME, password: import.meta.env.VITE_PASSWORD });`
