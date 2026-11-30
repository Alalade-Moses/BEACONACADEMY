import React from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle } from 'lucide-react';

export const SITE_ORIGIN = 'https://www.beaconbridgeacademics.co.uk';
export const DEFAULT_BLOG_IMAGE = '/pages/blog-hero.jpg';

/**
 * Normalise a user-entered blog slug or title into a clean, Google-friendly URL slug.
 * Example: "/10 Simple Ways to Boost Grades in 30 Days" -> "10-simple-ways-to-boost-grades-in-30-days"
 */
export function slugifyBlogSlug(input = '') {
  return String(input || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/^blog\//i, '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .slice(0, 140);
}

/**
 * Generate a URL-safe anchor ID for a section heading.
 */
export function slugifyHeading(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '') || 'section';
}

/**
 * Resolve a post cover/flyer image into a safe absolute URL (for OG/Schema) or relative URL (for <img>).
 */
export function resolveBlogImageUrl(url, { absolute = false } = {}) {
  const clean = String(url || '').trim();
  const chosen = isSafeMediaUrl(clean) ? clean : DEFAULT_BLOG_IMAGE;
  if (!absolute) return chosen;
  if (/^https?:\/\//i.test(chosen)) return chosen;
  return `${SITE_ORIGIN}${chosen.startsWith('/') ? '' : '/'}${chosen}`;
}

/**
 * Estimate reading time from Markdown content.
 */
export function estimateReadTime(content = '', type = 'article') {
  if (type === 'flyer') return 'Event Notice';
  const plain = String(content || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~-]/g, ' ')
    .trim();
  const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  return `${Math.max(1, Math.ceil(words / 200))} min read`;
}

/**
 * Validate URLs inside Markdown links / images to prevent javascript: or data: XSS.
 */
export function isSafeLinkUrl(url = '') {
  const trimmed = String(url || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('#')) return /^#[a-zA-Z0-9_-]+$/.test(trimmed);
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('\\')) return false;
    return true;
  }
  return /^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed);
}

export function isSafeMediaUrl(url = '') {
  const trimmed = String(url || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('..') || trimmed.includes('\\')) return false;
    return true;
  }
  return /^https?:\/\//i.test(trimmed);
}

/**
 * Parse Markdown into structured blocks once so the renderer, Table of Contents, and FAQ schema stay in sync.
 */
export function parseBlogMarkdown(markdown = '') {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  const usedIds = new Map();

  const nextAnchorId = (text) => {
    const base = slugifyHeading(text);
    const count = usedIds.get(base) || 0;
    usedIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Standalone image: ![alt](url)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (imgMatch && isSafeMediaUrl(imgMatch[2])) {
      blocks.push({
        type: 'image',
        alt: imgMatch[1].trim(),
        src: imgMatch[2].trim()
      });
      i += 1;
      continue;
    }

    // Headings (# -> treated as h2 so page always keeps strictly one <h1>; ## -> h2; ### -> h3; #### -> h4)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const hashCount = headingMatch[1].length;
      const level = hashCount <= 2 ? 2 : hashCount;
      const text = headingMatch[2].replace(/\s+#+$/, '').trim();
      blocks.push({
        type: 'heading',
        level,
        text,
        id: nextAnchorId(text)
      });
      i += 1;
      continue;
    }

    // Blockquote / callout (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({
        type: 'blockquote',
        text: quoteLines.join('\n').trim()
      });
      continue;
    }

    // Unordered list (- item or * item)
    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, '').trim());
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list (1. item)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, '').trim());
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Regular paragraph (collect consecutive non-special lines)
    const paraLines = [];
    while (i < lines.length) {
      const current = lines[i].trim();
      if (
        !current ||
        /^#{1,4}\s+/.test(current) ||
        /^[-*]\s+/.test(current) ||
        /^\d+\.\s+/.test(current) ||
        current.startsWith('>') ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(current) ||
        /^!\[([^\]]*)\]\(([^)\s]+)\)$/.test(current)
      ) {
        break;
      }
      paraLines.push(current);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
    }
  }

  return blocks;
}

/**
 * Extract level-2 headings for the clickable "In this guide" Table of Contents.
 */
export function extractHeadings(markdown = '') {
  return parseBlogMarkdown(markdown)
    .filter((b) => b.type === 'heading' && b.level === 2)
    .map((b) => ({ id: b.id, text: b.text }));
}

/**
 * Strip inline Markdown markers to produce clean plain text (e.g. for FAQ JSON-LD schema).
 */
export function stripInlineMarkdown(text = '') {
  return String(text || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

/**
 * Automatically detect FAQ Q&A items under an "## Frequently Asked Questions" (or "## FAQ") heading.
 * Returns [{ question, answer, id }] for both UI enhancement and Google FAQPage JSON-LD schema.
 */
export function extractFaqItems(markdown = '') {
  const blocks = parseBlogMarkdown(markdown);
  const faqs = [];
  let inFaqSection = false;
  let currentFaq = null;

  for (const block of blocks) {
    if (block.type === 'heading' && block.level === 2) {
      if (currentFaq && currentFaq.answerParts.length > 0) {
        faqs.push({
          id: currentFaq.id,
          question: stripInlineMarkdown(currentFaq.question),
          answer: currentFaq.answerParts.join(' ').trim()
        });
        currentFaq = null;
      }
      inFaqSection = /^(frequently asked questions|faqs?)\b/i.test(block.text.trim());
      continue;
    }

    if (!inFaqSection) continue;

    if (block.type === 'heading' && block.level === 3) {
      if (currentFaq && currentFaq.answerParts.length > 0) {
        faqs.push({
          id: currentFaq.id,
          question: stripInlineMarkdown(currentFaq.question),
          answer: currentFaq.answerParts.join(' ').trim()
        });
      }
      currentFaq = { id: block.id, question: block.text, answerParts: [] };
    } else if (currentFaq) {
      if (block.type === 'paragraph' || block.type === 'blockquote') {
        currentFaq.answerParts.push(stripInlineMarkdown(block.text));
      } else if (block.type === 'ul' || block.type === 'ol') {
        currentFaq.answerParts.push(block.items.map(stripInlineMarkdown).join(' '));
      }
    }
  }

  if (currentFaq && currentFaq.answerParts.length > 0) {
    faqs.push({
      id: currentFaq.id,
      question: stripInlineMarkdown(currentFaq.question),
      answer: currentFaq.answerParts.join(' ').trim()
    });
  }

  return faqs;
}

/**
 * Render inline Markdown (**bold**, *italic*, `code`, [label](url)) safely as React nodes.
 */
export function renderInlineMarkdown(text = '', keyPrefix = 'in') {
  const input = String(text || '');
  const tokens = [];
  const pattern = /(\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;

  let lastIndex = 0;
  let match;
  let partIdx = 0;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(input.slice(lastIndex, match.index));
    }

    const key = `${keyPrefix}-${partIdx++}`;
    if (match[2] !== undefined && match[3] !== undefined) {
      // Link: [label](href)
      const label = match[2];
      const href = match[3].trim();
      if (isSafeLinkUrl(href)) {
        if (href.startsWith('/')) {
          tokens.push(
            <Link
              key={key}
              to={href}
              className="text-[#050167] font-semibold underline decoration-[#40ffa7] decoration-2 underline-offset-2 hover:text-[#001f3f] hover:bg-[#40ffa7]/20 rounded px-0.5 transition-colors"
            >
              {label}
            </Link>
          );
        } else if (href.startsWith('#')) {
          tokens.push(
            <a
              key={key}
              href={href}
              className="text-[#050167] font-semibold underline decoration-[#40ffa7] decoration-2 underline-offset-2 hover:text-[#001f3f] transition-colors"
            >
              {label}
            </a>
          );
        } else {
          tokens.push(
            <a
              key={key}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#050167] font-semibold underline decoration-[#40ffa7] decoration-2 underline-offset-2 hover:text-[#001f3f] hover:bg-[#40ffa7]/20 rounded px-0.5 transition-colors"
            >
              {label}
            </a>
          );
        }
      } else {
        tokens.push(label);
      }
    } else if (match[4] !== undefined) {
      tokens.push(
        <strong key={key} className="font-bold text-slate-900">
          {match[4]}
        </strong>
      );
    } else if (match[5] !== undefined) {
      tokens.push(
        <em key={key} className="italic text-slate-800">
          {match[5]}
        </em>
      );
    } else if (match[6] !== undefined) {
      tokens.push(
        <code
          key={key}
          className="px-1.5 py-0.5 rounded-md bg-slate-100 text-[#050167] font-mono text-[0.9em]"
        >
          {match[6]}
        </code>
      );
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < input.length) {
    tokens.push(input.slice(lastIndex));
  }

  return tokens.length > 0 ? tokens : input;
}

/**
 * Full Editorial Article / Flyer Content Renderer.
 * Automatically groups FAQ Q&As under an "## Frequently Asked Questions" heading into clean cards.
 */
export const BlogContentRenderer = ({ content = '' }) => {
  const blocks = parseBlogMarkdown(content);
  if (blocks.length === 0) {
    return (
      <p className="text-slate-500 italic text-sm">
        No article body content has been added yet.
      </p>
    );
  }

  const elements = [];
  let inFaqSection = false;

  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];

    if (block.type === 'heading' && block.level === 2) {
      inFaqSection = /^(frequently asked questions|faqs?)\b/i.test(block.text.trim());
      elements.push(
        <h2
          key={`h2-${i}`}
          id={block.id}
          className="scroll-mt-28 text-xl sm:text-2xl font-black text-[#001f3f] tracking-tight mt-10 mb-4 pt-6 border-t border-slate-100 first:mt-0 first:pt-0 first:border-t-0"
        >
          {renderInlineMarkdown(block.text, `h2-${i}`)}
        </h2>
      );
      continue;
    }

    // Group FAQ question (###) + its following answer block(s) into a styled FAQ card
    if (inFaqSection && block.type === 'heading' && block.level === 3) {
      const answerBlocks = [];
      let j = i + 1;
      while (j < blocks.length && !(blocks[j].type === 'heading' && (blocks[j].level === 2 || blocks[j].level === 3))) {
        answerBlocks.push(blocks[j]);
        j += 1;
      }

      elements.push(
        <div
          key={`faq-${i}`}
          id={block.id}
          className="scroll-mt-28 my-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 p-5 sm:p-6 shadow-sm"
        >
          <h3 className="text-base sm:text-lg font-extrabold text-[#001f3f] flex items-start gap-2.5">
            <HelpCircle className="w-5 h-5 text-[#050167] shrink-0 mt-0.5" />
            <span>{renderInlineMarkdown(block.text, `faq-q-${i}`)}</span>
          </h3>
          <div className="mt-2.5 pl-7 space-y-2.5 text-sm sm:text-base text-slate-700 leading-relaxed">
            {answerBlocks.map((ab, aIdx) => {
              if (ab.type === 'ul') {
                return (
                  <ul key={aIdx} className="list-disc pl-5 space-y-1.5">
                    {ab.items.map((item, li) => (
                      <li key={li}>{renderInlineMarkdown(item, `faq-ul-${i}-${aIdx}-${li}`)}</li>
                    ))}
                  </ul>
                );
              }
              if (ab.type === 'ol') {
                return (
                  <ol key={aIdx} className="list-decimal pl-5 space-y-1.5">
                    {ab.items.map((item, li) => (
                      <li key={li}>{renderInlineMarkdown(item, `faq-ol-${i}-${aIdx}-${li}`)}</li>
                    ))}
                  </ol>
                );
              }
              if (ab.type === 'image') {
                return (
                  <figure key={aIdx} className="my-3">
                    <img
                      src={ab.src}
                      alt={ab.alt || 'FAQ illustration'}
                      loading="lazy"
                      className="w-full h-auto max-h-[480px] object-contain bg-white rounded-xl border border-slate-200 shadow-sm"
                    />
                    {ab.alt && (
                      <figcaption className="mt-1.5 text-center text-xs text-slate-500">
                        {ab.alt}
                      </figcaption>
                    )}
                  </figure>
                );
              }
              return (
                <p key={aIdx}>{renderInlineMarkdown(ab.text, `faq-p-${i}-${aIdx}`)}</p>
              );
            })}
          </div>
        </div>
      );

      i = j - 1;
      continue;
    }

    if (block.type === 'heading' && block.level === 3) {
      elements.push(
        <h3
          key={`h3-${i}`}
          id={block.id}
          className="scroll-mt-28 text-lg sm:text-xl font-bold text-slate-900 mt-7 mb-3"
        >
          {renderInlineMarkdown(block.text, `h3-${i}`)}
        </h3>
      );
      continue;
    }

    if (block.type === 'heading' && block.level === 4) {
      elements.push(
        <h4
          key={`h4-${i}`}
          id={block.id}
          className="scroll-mt-28 text-base font-bold text-slate-900 mt-5 mb-2"
        >
          {renderInlineMarkdown(block.text, `h4-${i}`)}
        </h4>
      );
      continue;
    }

    if (block.type === 'paragraph') {
      elements.push(
        <p key={`p-${i}`} className="text-[15px] sm:text-base text-slate-700 leading-[1.8] my-4">
          {renderInlineMarkdown(block.text, `p-${i}`)}
        </p>
      );
      continue;
    }

    if (block.type === 'ul') {
      elements.push(
        <ul key={`ul-${i}`} className="my-5 space-y-2.5 pl-6 list-disc marker:text-[#050167] text-[15px] sm:text-base text-slate-700 leading-relaxed">
          {block.items.map((item, idx) => (
            <li key={idx} className="pl-1">
              {renderInlineMarkdown(item, `ul-${i}-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (block.type === 'ol') {
      elements.push(
        <ol key={`ol-${i}`} className="my-5 space-y-2.5 pl-6 list-decimal marker:font-bold marker:text-[#050167] text-[15px] sm:text-base text-slate-700 leading-relaxed">
          {block.items.map((item, idx) => (
            <li key={idx} className="pl-1">
              {renderInlineMarkdown(item, `ol-${i}-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    if (block.type === 'blockquote') {
      elements.push(
        <blockquote
          key={`bq-${i}`}
          className="my-6 rounded-2xl border-l-4 border-[#050167] bg-[#f4f7fc] px-5 py-4 text-[15px] sm:text-base text-slate-800 leading-relaxed"
        >
          {block.text.split('\n').map((line, lIdx) => (
            <p key={lIdx} className={lIdx > 0 ? 'mt-2' : ''}>
              {renderInlineMarkdown(line, `bq-${i}-${lIdx}`)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    if (block.type === 'image') {
      elements.push(
        <figure key={`img-${i}`} className="my-7">
          <img
            src={block.src}
            alt={block.alt || 'Article illustration'}
            loading="lazy"
            className="w-full h-auto max-h-[640px] object-contain bg-slate-50/70 rounded-2xl border border-slate-200 shadow-sm mx-auto"
          />
          {block.alt && (
            <figcaption className="mt-2 text-center text-xs text-slate-500">
              {block.alt}
            </figcaption>
          )}
        </figure>
      );
      continue;
    }

    if (block.type === 'hr') {
      elements.push(<hr key={`hr-${i}`} className="my-8 border-slate-200" />);
    }
  }

  return <div className="blog-article-content">{elements}</div>;
};
