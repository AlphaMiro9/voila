import { defineConfig } from "astro/config";

// The bare recognition page (lab/) exists only for development and measurements: never part of the published site.
const lab = {
  name: "lab",
  hooks: {
    "astro:config:setup": ({ command, injectRoute }) => {
      if (command === "dev" || process.env.LAB) injectRoute({ pattern: "/lab", entrypoint: "./lab/lab.astro" });
    },
  },
};

// LAB=threads: the headers GitHub Pages cannot send, to compare one core with several
const headers = process.env.LAB === "threads"
  ? { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" }
  : {};

export default defineConfig({
  site: "https://alphamiro9.github.io",
  base: "/voila",
  integrations: [lab],
  server: { headers },
  devToolbar: { enabled: false },
  vite: { worker: { format: "es" } },
});
