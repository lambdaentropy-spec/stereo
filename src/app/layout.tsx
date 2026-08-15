import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Mono carries the "engineered" details: model names, token counts, timestamps,
// compare-mode column labels. It is part of the app's identity, not decoration.
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // The name alone is ambiguous in a browser tab or a link preview, so the
  // title carries what the app is; inner pages override it with "… · Stereo".
  title: "Stereo: compare two AI models",
  description:
    "Chat with Gemini, Groq, and Mistral in one place, and compare two models on the same prompt, side by side.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      {/*
        The app is exactly one viewport tall and never scrolls as a document.
        With `min-h-full` the body grew with the transcript, which stretched the
        sidebar and pushed the composer to the bottom of the page instead of
        pinning it. Scrolling belongs to the message list alone.
      */}
      <body className="flex h-dvh flex-col overflow-hidden">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:border focus:border-border focus:bg-surface-raised focus:px-3 focus:py-2 focus:text-sm focus:text-foreground"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
