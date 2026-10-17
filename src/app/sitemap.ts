import type { MetadataRoute } from "next";
import { CATEGORIES, getListedPosts, getPostsByCategory, type Post } from "@/lib/blog";
import { getAllTerms } from "@/lib/glossary";
import { getAllToolPages } from "@/lib/tool-pages";
import { LAUNCH_DATE, STATIC_ROUTES, absoluteUrl, isPrivatePath } from "@/lib/seo";

type Entry = MetadataRoute.Sitemap[number];

function toDate(iso: string | undefined, fallback: Date): Date {
  if (!iso) return fallback;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? fallback : d;
}

function postEntry(p: Post): Entry {
  return {
    url: absoluteUrl(`/blog/${p.category}/${p.slug}`),
    lastModified: toDate(p.updatedAt || p.publishedAt, LAUNCH_DATE),
    changeFrequency: "monthly",
    priority: 0.6,
  };
}

export default function sitemap(): MetadataRoute.Sitemap {
  const staticEntries: Entry[] = STATIC_ROUTES.map((r) => ({
    url: absoluteUrl(r.path),
    lastModified: toDate(r.lastModified, LAUNCH_DATE),
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));

  let posts: Post[] = [];
  try {
    posts = getListedPosts().filter((p) => !p.draft);
  } catch (e) {
    // The sitemap must still ship the static pages even if the blog index fails to read.
    console.error("[sitemap] could not load blog posts", e);
  }

  const postEntries = posts.map(postEntry);

  // A category page is listed only once it has something to show; its lastmod is its newest post.
  const categoryEntries: Entry[] = CATEGORIES.flatMap((c) => {
    const own = postEntries.filter((_, i) => posts[i].category === c.slug);
    if (own.length === 0) return [];
    const latest = own.reduce<Date>((acc, e) => {
      const d = e.lastModified instanceof Date ? e.lastModified : null;
      return d && d > acc ? d : acc;
    }, LAUNCH_DATE);
    // Paginated pages are crawlable through rel=next/prev; listing them lets crawlers find page 2+ directly.
    const { totalPages } = getPostsByCategory(c.slug, 1);
    return [
      {
        url: absoluteUrl(`/blog/${c.slug}`),
        lastModified: latest,
        changeFrequency: "weekly",
        priority: 0.5,
      },
      ...Array.from({ length: Math.max(0, totalPages - 1) }, (_, k) => ({
        url: absoluteUrl(`/blog/${c.slug}/page/${k + 2}`),
        lastModified: latest,
        changeFrequency: "weekly" as const,
        priority: 0.3,
      })),
    ];
  });

  const newest = (dates: string[]): Date =>
    dates.reduce<Date>((acc, iso) => {
      const d = toDate(iso, LAUNCH_DATE);
      return d > acc ? d : acc;
    }, LAUNCH_DATE);

  const terms = getAllTerms().filter((t) => !t.draft);
  const termEntries: Entry[] = terms.length
    ? [
        { url: absoluteUrl("/glossary"), lastModified: newest(terms.map((t) => t.updatedAt)), changeFrequency: "weekly", priority: 0.5 },
        ...terms.map((t) => ({
          url: absoluteUrl(`/glossary/${t.slug}`),
          lastModified: toDate(t.updatedAt, LAUNCH_DATE),
          changeFrequency: "monthly" as const,
          priority: 0.5,
        })),
      ]
    : [];

  const tools = getAllToolPages().filter((t) => !t.draft);
  const toolEntries: Entry[] = tools.length
    ? [
        { url: absoluteUrl("/tools"), lastModified: newest(tools.map((t) => t.updatedAt)), changeFrequency: "weekly", priority: 0.7 },
        ...tools.map((t) => ({
          url: absoluteUrl(`/tools/${t.slug}`),
          lastModified: toDate(t.updatedAt, LAUNCH_DATE),
          changeFrequency: "monthly" as const,
          priority: 0.7,
        })),
      ]
    : [];

  const seen = new Set<string>();
  return [...staticEntries, ...categoryEntries, ...postEntries, ...toolEntries, ...termEntries].filter((e) => {
    const path = e.url.replace(/^https?:\/\/[^/]+/i, "") || "/";
    if (isPrivatePath(path) || seen.has(e.url)) return false;
    seen.add(e.url);
    return true;
  });
}
