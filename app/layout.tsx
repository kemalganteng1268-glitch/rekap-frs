import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { AccessGateProvider } from "@/components/access-code-gate";
import { Toaster } from "@/components/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Rekap FRS — Teknik Informatika",
  description:
    "Rekap status pengisian FRS mahasiswa Program Studi Teknik Informatika, Semester Ganjil 2026/2027.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className="dark" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          <AccessGateProvider>
            <SiteHeader />
            <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
              {children}
            </main>
            <footer className="mx-auto w-full max-w-6xl px-4 pt-2 pb-8 text-xs text-muted-foreground sm:px-6">
              Aplikasi internal rekap FRS · Semester Ganjil 2026/2027 · Program
              Studi Teknik Informatika
            </footer>
            <Toaster position="top-center" />
          </AccessGateProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
