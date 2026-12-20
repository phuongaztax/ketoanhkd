import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Đóng gói tối giản cho Docker (deploy/docker-compose.yml)
  output: "standalone",
  serverExternalPackages: ["@electric-sql/pglite", "exceljs", "nodemailer"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
