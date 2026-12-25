import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "@/styles/base.css";
import "@/styles/hud.css";
import "@/styles/menu.css";

const fredoka = localFont({
  src: "./fonts/Fredoka.woff2",
  weight: "300 700",
  variable: "--font-fredoka",
});
const nunito = localFont({
  src: "./fonts/Nunito.woff2",
  weight: "200 1000",
  variable: "--font-nunito",
});

export const metadata: Metadata = {
  title: "Bear Hoodie Brawl",
  description:
    "A 3D fighting game in a sunny playroom. Pick a fighter and take on three wind-up toy robots.",
};

export const viewport: Viewport = {
  themeColor: "#7cc0f3",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${fredoka.variable} ${nunito.variable}`}>
      <body>{children}</body>
    </html>
  );
}
