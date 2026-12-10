import type { Metadata, Viewport } from "next";
import {
  Plus_Jakarta_Sans,
  Space_Grotesk,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const viewport: Viewport = {
  themeColor: "#262320",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: "Igatchaeats · Singapore HDB Void Deck Makan Gachapon",
  description:
    "16,720+ verified Singapore hawker stalls, kopitiams, cafes, and restaurants mapped to exact OneMap postal buildings. Spin the 3D void deck gachapon machine for an instant makan receipt by Walk, Bus, or Taxi.",
  keywords: [
    "Singapore food",
    "what to eat Singapore",
    "Singapore eateries",
    "hawker finder Singapore",
    "HDB void deck gachapon",
    "Igatchaeats",
  ],
  openGraph: {
    title: "Igatchaeats · Singapore HDB Void Deck Makan Gachapon",
    description:
      "Insert a $1 coin, turn the 3D die-cast crank, and pull a makan receipt from 16,720+ real Singapore eateries.",
    type: "website",
    locale: "en_SG",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#1F1D1A] text-[#F5F2EB] selection:bg-[#13A453] selection:text-white overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
