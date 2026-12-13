import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/markdown/posts' }),
  schema: ({ image }) => z.object({
    title: z.string(),
    tags: z.string(),
    date: z.coerce.date(),
    ready: z.boolean(),
    thumbnail: image(),
    slug: z.string(),
    summary: z.string(),
    readCount: z.number().default(0),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/markdown' }),
  schema: z.object({}).passthrough(),
});

// Site copywriting lives in src/markdown/copy/*.md (one file per area).
// Each file declares `section` in frontmatter; the union below validates shape
// at build time so copy edits fail fast instead of rendering broken pages.
const homeCopySchema = z.object({
  section: z.literal('home'),
  meta: z.object({
    title: z.string(),
    description: z.string(),
  }),
  hero: z.object({
    name: z.string(),
    jobTitle: z.string(),
    subtitle: z.string(),
    email: z.email(),
    links: z.object({
      linkedin: z.object({ label: z.string(), href: z.url() }),
      x: z.object({ label: z.string(), href: z.url() }),
      github: z.object({ label: z.string(), href: z.url() }),
      emailLabel: z.string(),
    }),
  }),
  expertise: z.object({
    heading: z.string(),
    items: z.array(z.object({
      title: z.string(),
      body: z.string(),
    })),
  }),
  selectedWork: z.object({
    heading: z.string(),
    items: z.array(z.string()),
  }),
  contact: z.object({
    heading: z.string(),
    ctaPrefix: z.string(),
    blogPrefix: z.string(),
    blogLinkLabel: z.string(),
  }),
});

const blogCopySchema = z.object({
  section: z.literal('blog'),
  meta: z.object({
    title: z.string(),
    description: z.string(),
    rssDescription: z.string(),
  }),
  hero: z.object({
    // Wrap highlighted words in **double asterisks** to render with <Highlight>.
    heading: z.string(),
    // Wrap accent phrases in **double asterisks** to render with accent color.
    lines: z.array(z.string()),
  }),
  articlesHeading: z.string(),
});

const projectsCopySchema = z.object({
  section: z.literal('projects'),
  heading: z.string(),
  items: z.array(z.object({
    name: z.string(),
    desc: z.string(),
    img: z.string(),
    link: z.string(),
    bgImg: z.string(),
    category: z.string().optional(),
    accent: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  })),
  sponsors: z.array(z.object({
    title: z.string(),
    name: z.string(),
    desc: z.string(),
    img: z.string(),
    link: z.string(),
  })),
});

const subscribeCopySchema = z.object({
  section: z.literal('subscribe'),
  meta: z.object({
    title: z.string(),
    description: z.string(),
  }),
  heading: z.string(),
  intro: z.string(),
  bullets: z.array(z.string()),
  closing: z.string(),
  form: z.object({
    placeholder: z.string(),
    ariaLabel: z.string(),
    buttonLabel: z.string(),
  }),
  messages: z.object({
    pending: z.string(),
    invalidDomain: z.string(),
    retry: z.string(),
    error: z.string(),
  }),
  widget: z.object({
    heading: z.string(),
    body: z.string(),
    placeholder: z.string(),
    buttonLabel: z.string(),
  }),
});

const siteCopySchema = z.object({
  section: z.literal('site'),
  footer: z.object({
    copyright: z.string(),
    privacyLabel: z.string(),
    uptimeLabel: z.string(),
  }),
  notFound: z.object({
    metaTitle: z.string(),
    metaDescription: z.string(),
    heading: z.string(),
    body: z.string(),
  }),
});

const copySchema = z.discriminatedUnion('section', [
  homeCopySchema,
  blogCopySchema,
  projectsCopySchema,
  subscribeCopySchema,
  siteCopySchema,
]);

const copy = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/markdown/copy' }),
  schema: copySchema,
});

export const collections = { posts, pages, copy };

export type Copy = z.infer<typeof copySchema>;
export type CopySection = Copy['section'];
export type CopyFor<S extends CopySection> = Extract<Copy, { section: S }>;
