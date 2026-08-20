import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { TimezoneSync } from "@/components/focus/timezone-sync";
import { PwaProvider } from "@/components/pwa/pwa-provider";
import { AppToaster } from "@/components/ui/app-toaster";

import "./globals.css";

const fontSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const fontMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Focus Space",
  description: "A calm place to run deep work sessions.",
  applicationName: "Focus Space",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Focus Space",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#212121",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Extensions (LanguageTool, Trancy, etc.) inject attributes on <html>/<body>
    // before hydration — ignore attribute mismatches on these roots only.
    <html
      lang="en"
      className={`${fontSans.variable} ${fontMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <PwaProvider>
          <TimezoneSync />
          <AppToaster />
          {children}
        </PwaProvider>
      </body>
    </html>
  );
}
