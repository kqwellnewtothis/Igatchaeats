import type { Metadata, Viewport } from "next";
import { Fredoka, Plus_Jakarta_Sans, Space_Mono } from "next/font/google";
import "./globals.css";

const fredoka = Fredoka({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const spaceMono = Space_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const viewport: Viewport = {
  themeColor: "#FFF9F0",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: "Igatchaeats · BLK 888 Singapore Food Gachapon",
  description:
    "Can't decide what to makan in Singapore? Drop a coin and spin the pastel HDB void deck Gachapon machine to roll a currently open hawker stall, cafe, or restaurant within walking distance!",
  keywords: [
    "Singapore food",
    "what to eat Singapore",
    "makan gachapon",
    "hawker food finder",
    "HDB void deck",
    "Igatchaeats",
    "Singapore supper",
  ],
  openGraph: {
    title: "Igatchaeats · BLK 888 Singapore Food Gachapon",
    description:
      "Insert a coin, twist the crank, and crack open a capsule for a currently open Singapore food spot within walking distance!",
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
      className={`${fredoka.variable} ${plusJakarta.variable} ${spaceMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#FFF9F0] text-[#3D3535] selection:bg-[#FFD6BA] selection:text-[#3D3535] overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
