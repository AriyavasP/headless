import type { Metadata } from "next";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { notFound } from "next/navigation";
import { pageTitle } from "@/config/site";
import { plainDescription } from "@/lib/seo/seo";

type PageProps = {
  params: Promise<{ slug: string[] }>;
};

const pagesDir = join(process.cwd(), "src/content/pages");
const titlesPath = join(pagesDir, "_titles.json");

type PageTitles = Record<string, string>;

async function getPageTitles(): Promise<PageTitles> {
  return JSON.parse(await readFile(titlesPath, "utf8")) as PageTitles;
}

function htmlPathFor(key: string): string {
  return join(pagesDir, `${key.replace(/\//g, "__")}.html`);
}

async function getPageTitle(slug: string[]): Promise<string | null> {
  const titles = await getPageTitles();
  return titles[slug.join("/")] ?? null;
}

export async function generateStaticParams(): Promise<{ slug: string[] }[]> {
  const titles = await getPageTitles();
  const params: { slug: string[] }[] = [];

  for (const key of Object.keys(titles)) {
    try {
      const html = await readFile(htmlPathFor(key), "utf8");
      if (html.trim().length > 0) {
        params.push({ slug: key.split("/") });
      }
    } catch {
      // Skip pages without a readable html file.
    }
  }

  return params;
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const title = await getPageTitle(slug);

  if (!title) {
    return {};
  }

  const key = slug.join("/");
  let html = "";

  try {
    html = await readFile(htmlPathFor(key), "utf8");
  } catch {
    return {};
  }

  if (html.trim().length === 0) {
    return {};
  }

  return {
    title: pageTitle(title, 1),
    description: plainDescription(html) || `${title} จาก 1577shop`,
    alternates: { canonical: `/${key}/` },
  };
}

export default async function StaticContentPage({ params }: PageProps) {
  const { slug } = await params;
  const key = slug.join("/");
  const titles = await getPageTitles();
  const title = titles[key];

  if (!title) {
    notFound();
  }

  let html = "";

  try {
    html = await readFile(htmlPathFor(key), "utf8");
  } catch {
    notFound();
  }

  if (html.trim().length === 0) {
    notFound();
  }

  return (
    <main className="container-home pb-[80px]">
      <h1 className="pt-[87px] pb-[87px] text-center font-head text-[28px] font-semibold text-navy">
        {title}
      </h1>
      <div
        className="content-prose"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </main>
  );
}
