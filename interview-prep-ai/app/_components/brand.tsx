export default function Brand({ href = "#top" }: { href?: string }) {
  return (
    <a href={href} className="inline-flex items-center gap-2 font-display text-title-md">
      <span aria-hidden="true" className="grid size-7 place-items-center rounded-sm bg-primary text-on-primary">K</span>
      KINETIX PREP
    </a>
  );
}
