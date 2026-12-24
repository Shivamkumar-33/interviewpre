import { Suspense, type ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import LoadingState from "./(workspace)/_components/loading-state";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingState />}>
      <ClerkProvider signInUrl="/login" signUpUrl="/register" afterSignOutUrl="/"
        signInForceRedirectUrl="/dashboard" signUpForceRedirectUrl="/dashboard"
        appearance={{ variables: {
          colorPrimary: "var(--color-primary)", colorPrimaryForeground: "var(--color-on-primary)",
          colorBackground: "var(--surface)", colorForeground: "var(--on-surface)",
          colorMutedForeground: "var(--on-surface-secondary)", colorInput: "var(--app-background)",
          colorInputForeground: "var(--on-surface)", colorBorder: "var(--border)",
          borderRadius: "var(--radius)", fontFamily: "var(--geist), sans-serif",
        } }}>
        {children}
      </ClerkProvider>
    </Suspense>
  );
}
