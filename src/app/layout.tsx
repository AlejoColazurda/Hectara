import { ClerkProvider } from "@clerk/nextjs";
import { esES } from "@clerk/localizations";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Hectara · Custodia de suelo para arrendadores",
  description: "Medí cuánta plata en suelo perdés al alquilar tu campo y protegela por contrato.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="h-full">
        {/* Clerk Core 3: el proveedor va dentro de <body> */}
        <ClerkProvider
          localization={esES}
          appearance={{
            variables: { colorPrimary: "#1E4D33", colorForeground: "#18201A", borderRadius: "0.75rem", fontFamily: "var(--font-geist-sans)" },
          }}
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
