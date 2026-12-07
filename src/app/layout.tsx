import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import "./globals.css";

export const metadata: Metadata = {
  title: "InternadoES — Simulador MINSAL 2027 (ENAI Rotatorio)",
  description:
    "Simulador médico gratuito, sin registro y sin rastreo para el Examen de Aspirantes a Internado Rotatorio MINSAL 2027 (El Salvador).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased">
        <a href="#main-content" className="skip-link visually-hidden">
          Saltar al contenido principal
        </a>
        <Navbar />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
