import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  accountId: "eb434b85f9078cd715f8970dbb66d97e",
  worker: {
    name: "winnies-store",
    entrypoint: "./src/worker/index.js",
    compatibilityDate: "2026-11-29",
    assets: {
      notFoundHandling: "404-page",
      runWorkerFirst: ["/api/*", "/media/*", "/admin", "/admin/*"],
    },
    observability: { enabled: true, logs: { enabled: true }, traces: { enabled: true } },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({ name: "winnie-store", id: "e51af4c7-be9a-4ba2-a0e6-9c8c278615ba" }),
      MEDIA: bindings.r2({ name: "winnie-store-assets" }),
      ADMIN_SETUP_TOKEN: bindings.secret(),
      RESEND_API_KEY: bindings.secret(),
      EMAIL_FROM: bindings.secret(),
    },
  },
});