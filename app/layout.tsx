import type { Metadata, Viewport } from "next";
import { Mukta, Rozha_One } from "next/font/google";
import "./globals.css";

const body = Mukta({ subsets: ["latin", "devanagari"], weight: ["400", "500", "600", "700"], variable: "--body" });
const display = Rozha_One({ subsets: ["latin", "devanagari"], weight: "400", variable: "--display" });

export const metadata: Metadata = {
  title: "Phas Gaya",
  description: "Hand a scammer over to Kamla aunty, a decoy who wastes their time, collects evidence and links the case to others.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#c8171e" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${body.variable} ${display.variable}`}><body>{children}</body></html>;
}
