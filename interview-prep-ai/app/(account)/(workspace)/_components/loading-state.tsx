export default function LoadingState() {
  return (
    <div role="status" className="mx-auto w-full max-w-[1440px] p-6">
      <p className="text-body-md text-on-surface-secondary">Loading your workspace…</p>
      <div aria-hidden="true" className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map(index => <div key={index} className="h-28 rounded-md border border-border bg-surface motion-safe:animate-pulse" />)}
      </div>
    </div>
  );
}
