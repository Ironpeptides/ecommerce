"use client";

const trunc = (s: string, n: number) =>
  s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s;

const getBase = (siteUrl?: string) =>
  (siteUrl ?? process.env.NEXT_PUBLIC_SITE_URL ?? "https://biomatrixlabs.com").replace(/\/$/, "");

const getHost = (base: string) => {
  try {
    return new URL(base).host;
  } catch {
    return base;
  }
};

export function SeoPreview({
  title,
  description,
  slug,
  basePath = "/blogs", // change to match your public blog route
  siteUrl,
}: {
  title: string;
  description: string;
  slug: string;
  basePath?: string;
  siteUrl?: string;
}) {
  const host = getHost(getBase(siteUrl));
  const crumbs = [host, ...basePath.split("/").filter(Boolean), slug]
    .filter(Boolean)
    .join(" › ");

  return (
    <div className="rounded-lg border bg-white p-4">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Google preview
      </p>
      <p className="truncate text-sm text-[#202124]">{crumbs}</p>
      <h3 className="mt-0.5 text-xl leading-snug text-[#1a0dab]">
        {trunc(title || "Your SEO title appears here", 60)}
      </h3>
      <p className="mt-1 text-sm leading-snug text-[#4d5156]">
        {trunc(description || "Your meta description appears here. Write 120 to 160 characters that make people want to click.", 160)}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        Approximate: Google truncates by pixel width, not character count.
      </p>
    </div>
  );
}

export function SocialPreview({
  title,
  description,
  image,
  siteUrl,
}: {
  title: string;
  description: string;
  image?: string;
  siteUrl?: string;
}) {
  const host = getHost(getBase(siteUrl));
  const hasImage = image && image !== "/placeholder.png";

  return (
    <div className="overflow-hidden rounded-lg border bg-white">
      <p className="px-4 pt-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Social share preview
      </p>
      <div className="mt-2">
        {hasImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="aspect-[1.91/1] w-full object-cover" />
        ) : (
          <div className="flex aspect-[1.91/1] w-full items-center justify-center bg-gray-100 text-xs text-muted-foreground">
            No image set (1200×630 recommended)
          </div>
        )}
        <div className="border-t bg-gray-50 p-3">
          <p className="text-xs uppercase text-muted-foreground">{host}</p>
          <p className="truncate text-sm font-semibold">{title || "Post title"}</p>
          <p className="line-clamp-2 text-xs text-muted-foreground">
            {description || "Post description"}
          </p>
        </div>
      </div>
    </div>
  );
}