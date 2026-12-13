export type CheckStatus = "pass" | "warn" | "fail";
export type CheckGroup =
  | "Keyword"
  | "Meta & URL"
  | "Content"
  | "Links & media"
  | "Readability";

export interface SeoCheck {
  id: string;
  group: CheckGroup;
  label: string;
  status: CheckStatus;
  detail: string;
  weight: number;
}

export interface SeoInput {
  html: string;
  title: string;
  seoTitle?: string;
  metaDescription?: string;
  slug?: string;
  focusKeyword?: string;
  thumbnail?: string;
  siteUrl?: string;
}

export interface SeoResult {
  score: number;
  checks: SeoCheck[];
  stats: { words: number; readingMinutes: number; keywordCount: number; density: number };
}

const norm = (s: string) =>
  s.toLowerCase().replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();

// Browser-only (uses DOMParser). Call it from a client component's effect.
export function analyzeSeo(input: SeoInput): SeoResult {
  const { title, seoTitle = "", metaDescription = "", slug = "", thumbnail = "" } = input;
  const keyword = norm(input.focusKeyword ?? "");

  const doc = new DOMParser().parseFromString(
    input.html.replace(/<\/(p|h[1-6]|li|blockquote|pre|div)>|<br\s*\/?>/gi, "$& "),
    "text/html"
  );
  const text = (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
  const words = text ? text.split(" ").length : 0;
  const normText = norm(text);

  const checks: SeoCheck[] = [];
  const add = (
    group: CheckGroup,
    id: string,
    label: string,
    status: CheckStatus,
    detail: string,
    weight = 1
  ) => checks.push({ id, group, label, status, detail, weight });

  const paragraphs = Array.from(doc.querySelectorAll("p"));
  const subheadings = Array.from(doc.querySelectorAll("h2, h3"));
  const kwCount = keyword ? normText.split(keyword).length - 1 : 0;
  const density =
    keyword && words ? ((kwCount * keyword.split(" ").length) / words) * 100 : 0;

  // ---------- Keyword ----------
  if (!keyword) {
    add("Keyword", "kw-set", "Focus keyword", "fail",
      "Set a focus keyword in the Meta tab to unlock keyword checks.", 2);
  } else {
    const effTitle = norm(seoTitle || title);
    add("Keyword", "kw-title", "Keyword in SEO title",
      effTitle.includes(keyword) ? "pass" : "fail",
      effTitle.includes(keyword)
        ? "Found in the title."
        : "Add the focus keyword to the SEO title, ideally near the start.", 2);

    add("Keyword", "kw-desc", "Keyword in meta description",
      norm(metaDescription).includes(keyword) ? "pass" : "fail",
      norm(metaDescription).includes(keyword)
        ? "Found in the meta description."
        : "Mention the focus keyword in the meta description.");

    add("Keyword", "kw-slug", "Keyword in URL slug",
      norm(slug).includes(keyword) ? "pass" : "warn",
      norm(slug).includes(keyword)
        ? "Found in the slug."
        : "Consider including the keyword in the slug.");

    const firstP = paragraphs.map((p) => p.textContent?.trim() ?? "").find(Boolean) ?? "";
    add("Keyword", "kw-intro", "Keyword in first paragraph",
      norm(firstP).includes(keyword) ? "pass" : "fail",
      norm(firstP).includes(keyword)
        ? "Found in the introduction."
        : "Use the keyword in the opening paragraph.");

    const inHeading = subheadings.some((h) => norm(h.textContent ?? "").includes(keyword));
    add("Keyword", "kw-heading", "Keyword in a subheading",
      inHeading ? "pass" : "warn",
      inHeading ? "Found in an H2/H3." : "Use the keyword (or a close variant) in at least one H2 or H3.");

    const dStatus: CheckStatus =
      density >= 0.5 && density <= 2.5 ? "pass" : density > 0 && density <= 3.5 ? "warn" : "fail";
    add("Keyword", "kw-density", "Keyword density", dStatus,
      `Used ${kwCount}× (${density.toFixed(2)}%). Aim for roughly 0.5% to 2.5%.` +
        (density > 3.5 ? " This looks like keyword stuffing." : ""));
  }

  // ---------- Meta & URL ----------
  const tLen = (seoTitle || title).trim().length;
  add("Meta & URL", "title-len", "SEO title length",
    tLen >= 30 && tLen <= 60 ? "pass" : tLen >= 1 && tLen <= 70 ? "warn" : "fail",
    `${tLen} characters. Aim for 30 to 60.`, 2);

  const dLen = metaDescription.trim().length;
  add("Meta & URL", "desc-len", "Meta description length",
    dLen >= 120 && dLen <= 160 ? "pass" : dLen >= 70 && dLen <= 180 ? "warn" : "fail",
    dLen === 0 ? "Missing. Write 120 to 160 characters." : `${dLen} characters. Aim for 120 to 160.`, 2);

  add("Meta & URL", "slug-len", "URL slug",
    slug && slug.length <= 75 ? "pass" : "warn",
    !slug ? "Slug is empty." : slug.length <= 75 ? "Short and readable." : "Slug is long. Shorter URLs perform better.");

  // ---------- Content ----------
  add("Content", "words", "Word count",
    words >= 600 ? "pass" : words >= 300 ? "warn" : "fail",
    `${words} words. Aim for 600+ for most informational posts.`, 2);

  const h1s = doc.querySelectorAll("h1").length;
  add("Content", "h1", "No extra H1 in the body",
    h1s === 0 ? "pass" : "fail",
    h1s === 0 ? "Good, the post title is the H1." : `${h1s} H1 found. Use H2/H3 in the body.`);

  const h2s = doc.querySelectorAll("h2").length;
  add("Content", "h2", "Subheadings",
    h2s >= 2 ? "pass" : h2s === 1 ? "warn" : "fail",
    `${h2s} H2 headings. Break the post into sections with at least 2.`);

  // ---------- Links & media ----------
  let siteHost = "";
  try { siteHost = new URL(input.siteUrl ?? "").host; } catch {}
  const hrefs = Array.from(doc.querySelectorAll("a[href]")).map((a) => a.getAttribute("href") ?? "");
  const isInternal = (h: string) => h.startsWith("/") || (!!siteHost && h.includes(siteHost));
  const internal = hrefs.filter(isInternal).length;
  const external = hrefs.filter((h) => /^https?:\/\//i.test(h) && !isInternal(h)).length;

  add("Links & media", "internal", "Internal links",
    internal >= 2 ? "pass" : internal === 1 ? "warn" : "fail",
    `${internal} internal link(s). Link to 2 or more related posts or pages.`);
  add("Links & media", "external", "External links",
    external >= 1 ? "pass" : "warn",
    `${external} external link(s). Citing a credible source helps trust.`);

  const imgs = Array.from(doc.querySelectorAll("img"));
  const noAlt = imgs.filter((i) => !i.getAttribute("alt")?.trim()).length;
  add("Links & media", "images", "Images in content",
    imgs.length > 0 ? "pass" : "warn",
    imgs.length > 0 ? `${imgs.length} image(s).` : "Add at least one relevant image.");
  if (imgs.length > 0) {
    add("Links & media", "alt", "Image alt text",
      noAlt === 0 ? "pass" : "fail",
      noAlt === 0 ? "All images have alt text." : `${noAlt} image(s) missing alt text.`, 2);
  }
  add("Links & media", "thumb", "Featured image",
    thumbnail && thumbnail !== "/placeholder.png" ? "pass" : "fail",
    thumbnail && thumbnail !== "/placeholder.png" ? "Set." : "Upload a thumbnail in the Meta tab.");

  // ---------- Readability ----------
  const sentences = text.split(/[.!?]+\s/).filter((s) => s.trim());
  if (sentences.length > 0) {
    const longRatio =
      sentences.filter((s) => s.trim().split(/\s+/).length > 20).length / sentences.length;
    add("Readability", "sentences", "Sentence length",
      longRatio <= 0.25 ? "pass" : longRatio <= 0.4 ? "warn" : "fail",
      `${Math.round(longRatio * 100)}% of sentences exceed 20 words. Keep it under 25%.`);
  }
  const longParas = paragraphs.filter(
    (p) => (p.textContent ?? "").trim().split(/\s+/).filter(Boolean).length > 150
  ).length;
  add("Readability", "paras", "Paragraph length",
    longParas === 0 ? "pass" : longParas <= 2 ? "warn" : "fail",
    longParas === 0 ? "Paragraphs are a good length." : `${longParas} paragraph(s) over 150 words. Split them up.`);

  // ---------- Score ----------
  const value = { pass: 1, warn: 0.5, fail: 0 } as const;
  const totalWeight = checks.reduce((s, c) => s + c.weight, 0);
  const earned = checks.reduce((s, c) => s + c.weight * value[c.status], 0);

  return {
    score: totalWeight ? Math.round((earned / totalWeight) * 100) : 0,
    checks,
    stats: {
      words,
      readingMinutes: Math.max(1, Math.round(words / 200)),
      keywordCount: kwCount,
      density,
    },
  };
}