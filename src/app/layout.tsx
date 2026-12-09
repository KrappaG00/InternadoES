import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { PwaRegister } from "@/components/layout/PwaRegister";
import { PortalProvider } from "@/lib/portal/store";
import "./globals.css";

export const metadata: Metadata = {
  title: "Portal de Estudio Doctorado en Medicina UES — Plan D00101 2025",
  description:
    "Portal académico PWA para el Doctorado en Medicina (Plan 2025, D00101) de la Universidad de El Salvador e Internado Rotatorio MINSAL.",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <head>
        <meta name="color-scheme" content="light dark" />
        <meta name="theme-color" content="#0f766e" />
      </head>
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100">
        <ThemeProvider>
          <PortalProvider>
            <PwaRegister />
            <a href="#main-content" className="skip-link visually-hidden">
              Saltar al contenido principal
            </a>
            <Navbar />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <Footer />
          </PortalProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
