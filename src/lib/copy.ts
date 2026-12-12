import { getEntry } from 'astro:content';
import type { CopyFor, CopySection } from '@/content.config';

// Load validated frontmatter from src/markdown/copy/<section>.md.
export async function getCopy<S extends CopySection>(section: S): Promise<CopyFor<S>> {
  const entry = await getEntry('copy', section);
  if (!entry || entry.data.section !== section) {
    throw new Error(`Missing copy file: src/markdown/copy/${section}.md`);
  }
  return entry.data as CopyFor<S>;
}

// Split a string containing **accented** spans into plain and highlighted segments.
export function parseEmphasis(text: string): Array<{ text: string; accent: boolean }> {
  const parts: Array<{ text: string; accent: boolean }> = [];
  const regex = /\*\*(.+?)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, match.index), accent: false });
    }
    parts.push({ text: match[1], accent: true });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex), accent: false });
  }

  return parts;
}
