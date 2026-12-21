import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components";
import { I18nProvider } from "@/context/I18nProvider";
import { PwaRegister } from "@/components/PwaRegister";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  applicationName: "InsureTalk",
  title: "InsureTalk",
  description: "Private communication platform",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "InsureTalk",
    description: "Private communication platform",
    type: "website",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "InsureTalk",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="overflow-x-hidden" suppressHydrationWarning>
      <body className={`${inter.className} antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <I18nProvider>
            <PwaRegister />
            {children}
            <Toaster position="top-right" richColors closeButton />
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
