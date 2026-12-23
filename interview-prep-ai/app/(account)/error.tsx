"use client";

export default function AccountError({ reset }: { reset: () => void }) {
  return (
    <section role="alert" className="rounded border border-border bg-surface p-6">
      <h1 className="text-headline-md">Account temporarily unavailable</h1>
      <p className="my-3">We couldn’t load your account. Please try again.</p>
      <button className="rounded bg-primary px-4 py-2 text-on-primary" onClick={reset}>Try again</button>
    </section>
  );
}
