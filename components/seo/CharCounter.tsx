"use client";

export default function CharCounter({
  value,
  min,
  max,
}: {
  value: string;
  min: number;
  max: number;
}) {
  const len = value?.length ?? 0;
  const tone =
    len === 0
      ? { text: "text-muted-foreground", bar: "bg-gray-300" }
      : len > max
        ? { text: "text-red-600", bar: "bg-red-500" }
        : len < min
          ? { text: "text-amber-600", bar: "bg-amber-500" }
          : { text: "text-green-600", bar: "bg-green-500" };

  return (
    <div className="mt-1.5 flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100">
        <div
          className={`h-full rounded-full transition-all ${tone.bar}`}
          style={{ width: `${Math.min(100, (len / max) * 100)}%` }}
        />
      </div>
      <span className={`text-xs tabular-nums ${tone.text}`}>
        {len}/{max}
      </span>
    </div>
  );
}