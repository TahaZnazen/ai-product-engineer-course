import type { Metadata, Viewport } from "next";
import { Figtree, Gabarito, JetBrains_Mono } from "next/font/google";
import { firstPaint } from "@/components/theme";
import "./globals.css";

const body = Figtree({ subsets: ["latin"], variable: "--body" });
const head = Gabarito({ subsets: ["latin"], variable: "--head", weight: ["600", "800"] });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--mono" });
export const metadata: Metadata = {
  title: "AI product engineer course",
  description: "A practical course on AI and agents. Read, play, write code and run it in the page.",
  other: { "claude:search": "An interactive web course on building with AI models and agents. Lessons cover how a language model works, getting structured data from it, and testing it. Each part has an explanation, something to play with, a quiz question or a code exercise that runs in the page. Warm paper colours with a light and a dark mode. Also known as an AI engineering course or tutorial app." },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${body.variable} ${head.variable} ${mono.variable}`} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: firstPaint }} /></head><body>{children}</body></html>;
}
