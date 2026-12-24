import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata } from "next";
import { Google_Sans, Grandstander } from "next/font/google";
import type { ReactNode } from "react";
import { messages } from "@/lib/messages/messages";
import { cssVariables } from "@/styles/cssVariables";
import "./globals.css";

// Downloaded at build time and served by the app. No adjusted fallback: until a
// font loads, and for letters it lacks, the system font shows.
const headingFont = Grandstander({
  subsets: ["latin", "latin-ext"],
  weight: "700",
  variable: "--font-grandstander",
  adjustFontFallback: false,
});
const googleButtonFont = Google_Sans({
  subsets: ["latin"],
  weight: "500",
  variable: "--font-google-sans",
  adjustFontFallback: false,
  // Only the signed-out view uses it, so no other page should fetch it early.
  preload: false,
});

export const metadata: Metadata = {
  title: messages.appName,
  description: messages.description,
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="pt-BR"
      className={`${headingFont.variable} ${googleButtonFont.variable}`}
    >
      <head>
        <style>{cssVariables()}</style>
      </head>
      <body>
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
