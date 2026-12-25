import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "@/styles/tokens.css";
import "@/styles/base.css";

const rubik = localFont({
  src: "./fonts/Rubik.woff2",
  weight: "300 900",
  variable: "--font-rubik",
});
/** For words that are shouted: the logo, room codes and the announcer. */
const rubikMono = localFont({
  src: "./fonts/RubikMonoOne.woff2",
  weight: "400",
  variable: "--font-rubik-mono",
});

export const metadata: Metadata = {
  title: "Bear Hoodie Brawl",
  description:
    "A 3D fighting game in a sunny playroom. Take on three wind-up toy robots, or play online with a friend.",
};

export const viewport: Viewport = {
  themeColor: "#141852",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${rubik.variable} ${rubikMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
