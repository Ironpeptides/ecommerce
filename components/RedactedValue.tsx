// components/RedactedValue.tsx
export function MaskedValue({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="text-muted-foreground">—</span>;
  return (
    <span
      className="text-muted-foreground italic"
      title="Hidden for privacy"
    >
      {value}
    </span>
  );
}