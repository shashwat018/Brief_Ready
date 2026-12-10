import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Italiana, Newsreader } from "next/font/google";
import { PageWipe } from "@/components/page-wipe";
import "./globals.css";

const sans = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin", "latin-ext"] });
// Italic only: this face is reserved for the client's own words.
const quote = Newsreader({ variable: "--font-newsreader", subsets: ["latin", "latin-ext"], style: "italic", axes: ["opsz"] });

// Main headings. Stands in for Domaine Sans, which needs a paid web licence: with the files, swap this for next/font/local.
const title = Italiana({ variable: "--font-italiana", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: { default: "BriefReady: find out what the client meant", template: "%s | BriefReady" },
  description: "Paste a client's message. See what they confirmed, what is unclear and what is missing, and copy the questions to send before you quote.",
};

export const viewport: Viewport = { themeColor: "#f8fafc", colorScheme: "light" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${sans.variable} ${quote.variable} ${title.variable}`}>
      <body>
        <PageWipe>{children}</PageWipe>
      </body>
    </html>
  );
}
