import { defineConfig } from "@playwright/test";

// Needs a build first: npm run build && npm run e2e
export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3105",
    // On your own computer it uses the Chrome that is installed.
    channel: process.env.CI ? undefined : "chrome",
    contextOptions: { reducedMotion: "reduce" },
  },
  projects: [
    { name: "computer", use: { viewport: { width: 1280, height: 900 } } },
    { name: "phone", use: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true } },
  ],
  // No key, so the tests cost nothing and also show that the site works when the AI does not.
  webServer: { command: "npm run start -- -p 3105", url: "http://localhost:3105", env: { GROQ_API_KEY: "", GEMINI_API_KEY: "", ANTHROPIC_API_KEY: "", OLLAMA_MODEL: "", READS_PER_HOUR: "9999" } },
});
