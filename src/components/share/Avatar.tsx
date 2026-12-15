/** Initial-in-a-circle placeholder for a person. Decorative. */
export function Avatar({ name }: { name: string }) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-medium text-accent"
    >
      {initial}
    </span>
  );
}
