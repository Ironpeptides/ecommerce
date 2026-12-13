"use client";

import { useEffect, useState, type ReactElement } from "react";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { analyzeSeo, CheckGroup, CheckStatus, SeoInput, SeoResult } from "@/lib/seo-analysis";

const ICON: Record<CheckStatus, ReactElement> = {
  pass: <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />,
  warn: <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />,
  fail: <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />,
};

const ORDER: Record<CheckStatus, number> = { fail: 0, warn: 1, pass: 2 };
const GROUPS: CheckGroup[] = ["Keyword", "Meta & URL", "Content", "Links & media", "Readability"];

export default function SeoChecklist(props: SeoInput) {
  const { html, title, seoTitle, metaDescription, slug, focusKeyword, thumbnail, siteUrl } = props;
  const [result, setResult] = useState<SeoResult | null>(null);

  // Debounced so analysis doesn't run on every keystroke
  useEffect(() => {
    const t = setTimeout(
      () =>
        setResult(
          analyzeSeo({ html, title, seoTitle, metaDescription, slug, focusKeyword, thumbnail, siteUrl })
        ),
      400
    );
    return () => clearTimeout(t);
  }, [html, title, seoTitle, metaDescription, slug, focusKeyword, thumbnail, siteUrl]);

  if (!result) {
    return <div className="rounded-lg border bg-white p-4 text-sm text-muted-foreground">Analysing…</div>;
  }

  const { score, checks, stats } = result;
  const tone =
    score >= 80 ? "text-green-600 bg-green-500" : score >= 50 ? "text-amber-600 bg-amber-500" : "text-red-600 bg-red-500";
  const [textTone, barTone] = tone.split(" ");
  const passed = checks.filter((c) => c.status === "pass").length;

  return (
    <aside className="rounded-lg border bg-white text-zinc-900 shadow-sm">
      <div className="border-b p-4">
        <div className="flex items-baseline justify-between">
          <h3 className="font-semibold">SEO score</h3>
          <span className={`text-2xl font-bold tabular-nums ${textTone}`}>{score}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
          <div className={`h-full rounded-full transition-all ${barTone}`} style={{ width: `${score}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {passed}/{checks.length} passed · {stats.words} words · ~{stats.readingMinutes} min read
        </p>
      </div>

      <div className="max-h-[70vh] space-y-4 overflow-y-auto p-4">
        {GROUPS.map((group) => {
          const items = checks
            .filter((c) => c.group === group)
            .sort((a, b) => ORDER[a.status] - ORDER[b.status]);
          if (!items.length) return null;
          return (
            <section key={group}>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {group}
              </h4>
              <ul className="space-y-2">
                {items.map((c) => (
                  <li key={c.id} className="flex gap-2">
                    {ICON[c.status]}
                    <div>
                      <p className="text-sm font-medium leading-tight">{c.label}</p>
                      <p className="text-xs text-muted-foreground">{c.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </aside>
  );
}