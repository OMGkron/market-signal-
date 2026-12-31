import type { NextConfig } from "next";

const config: NextConfig = {
  turbopack: { root: __dirname },
  // PDF.js memuat file worker-nya sendiri dari node_modules; jangan dibundel.
  serverExternalPackages: ["pdfjs-dist"],
  experimental: {
    // Impor dari file: file paling besar 4 MB (lib/file-text.ts), ditambah ruang untuk isian formulir.
    serverActions: { bodySizeLimit: "5mb" },
  },
};

export default config;
