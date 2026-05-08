import type { Metadata } from "next";
import { Montserrat, JetBrains_Mono } from "next/font/google";
import "../globals.css";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { AppStateProvider } from "@/context/AppStateContext";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "sonner";

const montserrat = Montserrat({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: "Inteligencia GHL",
  description: "Plataforma de inteligencia externa para GoHighLevel",
};

export default function RootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  return <LocalizedLayout children={children} params={params} />;
}

async function LocalizedLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={`${montserrat.variable} ${jetbrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="h-full flex bg-slate-50 font-sans" suppressHydrationWarning>
        <NuqsAdapter>
          <NextIntlClientProvider messages={messages}>
            <ThemeProvider>
              <AppStateProvider>
                <Sidebar />
                <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
                  <Topbar />
                  {/*
                    Main content area: overflow-y-auto allows pages like Settings,
                    Snapshots, Brain etc. to scroll freely. The Chat page manages its
                    own internal overflow-hidden to keep input anchored.
                  */}
                  <main id="main-content" className="flex-1 overflow-y-auto flex flex-col relative" tabIndex={-1}>
                    {children}
                  </main>
                </div>
                <Toaster position="top-right" richColors closeButton />
              </AppStateProvider>
            </ThemeProvider>
          </NextIntlClientProvider>
        </NuqsAdapter>
      </body>
    </html>
  );
}
