import type { Metadata, Viewport } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "TERRA TIGERS 2026 - Official Championship Scrutineering",
  description:
    "Official registration and competitor scrutineering portal for TERRA TIGERS Motorsport & Off-Road Championship.",
  icons: {
    icon: [
      { url: "/terra_tigers_logo.png", type: "image/png" },
      { url: "/favicon.ico" },
    ],
    shortcut: "/terra_tigers_logo.png",
    apple: "/terra_tigers_logo.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="overflow-x-hidden">
      <body className="flex flex-col min-h-screen bg-[#070a10] text-gray-100 antialiased selection:bg-[#C97B36] selection:text-white overflow-x-hidden">
        <Navbar />
        <main className="flex-1 w-full">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
