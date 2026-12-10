import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // exceljs membaca/menulis buffer .xlsx di Node runtime — biarkan di-bundle
  // oleh Node, bukan oleh webpack/turbopack.
  serverExternalPackages: ["exceljs"],
  // Pakai folder proyek sebagai root turbopack (ada package-lock milik folder
  // induk di luar proyek yang bisa membuat Next salah menebak workspace root).
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
