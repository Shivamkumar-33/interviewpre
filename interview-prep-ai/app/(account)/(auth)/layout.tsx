import type { ReactNode } from "react";
import Brand from "@/app/_components/brand";
import ThemeToggle from "@/app/_components/theme-toggle";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="flex h-16 items-center justify-between border-b border-border px-4 lg:px-8">
        <Brand href="/" />
        <ThemeToggle />
      </header>
      <main className="mx-auto flex min-h-[65vh] w-full max-w-3xl items-center justify-center px-4 py-12">
        {children}
      </main>
    </>
  );
}
