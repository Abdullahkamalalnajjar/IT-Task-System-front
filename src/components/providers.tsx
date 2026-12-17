"use client";

import { SWRConfig } from "swr";
import { AuthProvider } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";
import { ToastProvider } from "@/components/ui/toast";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SWRConfig value={{ shouldRetryOnError: false, keepPreviousData: true }}>
      <I18nProvider>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>{children}</AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </I18nProvider>
    </SWRConfig>
  );
}
