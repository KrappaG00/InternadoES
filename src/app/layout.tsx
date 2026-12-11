import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { PwaRegister } from "@/components/layout/PwaRegister";
import { cookies } from "next/headers";
import { SESSION_COOKIE, getSessionSecret, verifySession } from "@/lib/auth/session";
import { PortalProvider } from "@/lib/portal/store";
import "./globals.css";

export const metadata: Metadata = {
  title: "Med8ES — Doctorado en Medicina",
  description:
    "Portal académico PWA Med8ES para el Doctorado en Medicina e Internado Rotatorio MINSAL.",
  manifest: "/manifest.webmanifest",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await verifySession(token, getSessionSecret());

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
            <Navbar authRole={session?.r ?? null} />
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
