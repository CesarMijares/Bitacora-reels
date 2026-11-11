import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Bitácora", description: "Producción de contenido con IA, con aprobación por etapas y publicación automática." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&family=Roboto:wght@500&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
