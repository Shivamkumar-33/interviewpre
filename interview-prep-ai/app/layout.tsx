import type { Metadata } from "next";
import { Geist, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const geist = Geist({ variable: "--geist", subsets: ["latin"] });
const display = Space_Grotesk({ variable: "--space-grotesk", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Kinetix Prep — The interview study workspace",
  description: "Explore a technical interview workflow from question configuration to written answers and structured feedback.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geist.variable} ${display.variable} ${mono.variable}`}>
      <body className="antialiased">
        <Script src="/theme.js" strategy="beforeInteractive" />
        {children}
      </body>
    </html>
  );
}
