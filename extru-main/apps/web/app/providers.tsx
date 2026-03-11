'use client';

import { TRPCProvider } from "~/trpc/client";
import { ThemeProvider } from "./_components/theme-provider";
import React from "react";

export function Providers({ children }: React.PropsWithChildren) {
  return (
    <TRPCProvider>
      <ThemeProvider>
        {children}
      </ThemeProvider>
    </TRPCProvider>
  );
}

