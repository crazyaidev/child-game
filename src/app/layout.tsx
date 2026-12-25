import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "@/styles/tokens.css";
import "@/styles/base.css";

/** One family for everything that is read. Its width changes too: wide for names, narrow for numbers. */
const archivo = localFont({
  src: "./fonts/Archivo.woff2",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
  variable: "--font-archivo",
});
/** Written with a brush. It only holds the characters that turn up in the game. */
const yujiBoku = localFont({
  src: "./fonts/YujiBoku.woff2",
  weight: "400",
  variable: "--font-yuji-boku",
  fallback: ["Kaiti TC", "KaiTi", "STKaiti", "serif"],
  adjustFontFallback: false,
});

/** The site's own address, which links to the preview picture need. Vercel knows it. */
const address = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(`${address.startsWith("localhost") ? "http" : "https"}://${address}`),
  title: "Eight Masters",
  description:
    "A 3D fighting game with eight great names of Chinese martial arts. Learn their styles, beat all eight, or play online against a friend.",
};

export const viewport: Viewport = {
  themeColor: "#182022",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${yujiBoku.variable}`}>
      <body>{children}</body>
    </html>
  );
}
