import "@extru/ui/styles/globals.css";

import { geistMono, geistSans } from "@extru/ui/fonts";

import { Providers } from "~/app/providers";

import { cn } from "@extru/ui/lib/utils";

import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "extru",
  description: "Made by humans on earth!",
  creator: "@CraftCode",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

const themeScript = `
  (function() {
    try {
      var theme = localStorage.getItem('theme');
      var supportDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches === true;
      if (!theme && supportDarkMode) theme = 'dark';
      if (!theme) theme = 'light';
      document.documentElement.classList.add(theme);
      document.documentElement.setAttribute('data-theme', theme);
    } catch (e) {}
  })();
`;

import { auth } from "@extru/auth";
import { headers } from "next/headers";
import { NavBar } from "./_components/nav-bar";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={cn(geistSans.variable, geistMono.variable, "min-h-screen bg-background text-foreground transition-colors duration-500 font-sans antialiased overflow-x-hidden")}>
        <Providers>
          {/* Global Ambient Background */}
          <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none opacity-20 dark:opacity-40 transition-opacity duration-500">
            <div className="absolute top-[-10%] right-[-5%] h-[600px] w-[600px] rounded-full bg-primary/20 blur-[120px]" />
            <div className="absolute bottom-[-10%] left-[-5%] h-[500px] w-[500px] rounded-full bg-blue-500/10 blur-[120px]" />
          </div>

          <NavBar
            userName={session?.user?.name}
            userImage={session?.user?.image ?? undefined}
          />
          <div className="relative z-10">
            {children}
          </div>
        </Providers>
      </body>
    </html>
  );
}
