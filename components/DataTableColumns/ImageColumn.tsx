// components/DataTableColumns/ImageColumn.tsx
import Image from "next/image";
import React from "react";
import { User } from "lucide-react";

function isUsableImageSrc(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value !== "[redacted]" &&
    // next/image rejects relative paths that don't start with "/"
    (value.startsWith("/") ||
      value.startsWith("http://") ||
      value.startsWith("https://"))
  );
}

export default function ImageColumn({
  row,
  accessorKey,
}: {
  row: any;
  accessorKey: any;
}) {
  const imageUrl = row.getValue(`${accessorKey}`);
  const alt = row.getValue("name") ?? String(accessorKey);

  if (!isUsableImageSrc(imageUrl)) {
    // Fallback: no placeholder file dependency, no broken-image icon.
    return (
      <div className="h-[50px] w-[50px] shrink-0 rounded-md bg-muted flex items-center justify-center">
        <User className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
        <span className="sr-only">{alt}</span>
      </div>
    );
  }

  return (
    <div className="shrink-0">
      <Image
        alt={String(alt)}
        className="aspect-square rounded-md object-cover"
        height={50}
        width={50}
        src={imageUrl}
      />
    </div>
  );
}