import { Suspense, type ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import Brand from "@/app/_components/brand";
import ThemeToggle from "@/app/_components/theme-toggle";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="flex h-16 items-center justify-between border-b border-border px-4 lg:px-8">
        <Brand href="/" />
        <ThemeToggle />
      </header>
      <main className="mx-auto flex min-h-[65vh] w-full max-w-3xl items-center justify-center px-4 py-12">
        <Suspense fallback={<p role="status">Loading your account…</p>}>
          <ClerkProvider signInUrl="/login" signUpUrl="/register" afterSignOutUrl="/"
            signInForceRedirectUrl="/dashboard" signUpForceRedirectUrl="/dashboard"
            appearance={{ variables: {
              colorPrimary: "#D9F957", colorPrimaryForeground: "#0A0A0A",
              colorBackground: "var(--surface)", colorForeground: "var(--on-surface)",
              colorMutedForeground: "var(--on-surface-secondary)", colorInput: "var(--app-background)",
              colorInputForeground: "var(--on-surface)", colorBorder: "var(--border)",
              borderRadius: "6px", fontFamily: "var(--geist), sans-serif",
            } }}>
            {children}
          </ClerkProvider>
        </Suspense>
      </main>
    </>
  );
}
