import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components";
import { I18nProvider } from "@/context/I18nProvider";
import { PwaRegister } from "@/components/PwaRegister";
import { Inter, Poppins } from "next/font/google";
import { Toaster } from "sonner";

const inter = Inter({ subsets: ["latin"] });
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["800"],
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  applicationName: "InsureTalk",
  title: "InsureTalk",
  description: "Private insurance communication & payment coordination platform",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "InsureTalk",
    description: "Private insurance communication & payment coordination platform",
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
  themeColor: "#1E3F73",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`overflow-x-hidden ${poppins.variable}`}
      suppressHydrationWarning
    >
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
