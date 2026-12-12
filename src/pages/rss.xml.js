import rss from '@astrojs/rss';
import { getPagesFromDB } from '@/lib/contentFetcher';
import { getCopy } from '@/lib/copy';

export async function GET(context) {
  const [{ pages }, blogCopy] = await Promise.all([
    getPagesFromDB(),
    getCopy('blog'),
  ]);

  return rss({
    title: blogCopy.meta.title,
    description: blogCopy.meta.rssDescription,
    site: context.site,
    items: pages.map((page) => ({
      title: page.title,
      description: page.summary,
      pubDate: new Date(page.rawDate),
      link: `/en/${page.tag}/${page.slug}`,
    })),
  });
}
