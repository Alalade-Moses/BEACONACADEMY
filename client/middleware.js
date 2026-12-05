/**
 * Vercel Edge Routing & Dynamic Blog SEO Middleware (zero dependencies, standard Web Request/Response)
 *
 * 1. Subdomain routing:
 *    - https://tutors.beaconbridgeacademics.co.uk/ -> prerendered /tutor-waitlist/index.html
 *    - https://tutors.beaconbridgeacademics.co.uk/sitemap.xml -> dedicated single-host XML sitemap
 * 2. Live XML sitemap:
 *    - https://www.beaconbridgeacademics.co.uk/sitemap.xml -> dynamic Railway sitemap (all 14 static www pages + all published /blog/:slug posts)
 * 3. Dedicated Blog Post SEO, Social Cards & Wave-1 Semantic HTML:
 *    - /blog/:slug -> fetches live post and injects exact Title tag, Meta description, Keywords, Canonical URL,
 *      Open Graph, Twitter Card, BlogPosting + BreadcrumbList + FAQPage JSON-LD, AND semantic <article> HTML
 *      inside <div id="root"> for immediate Googlebot Wave-1 indexing and WhatsApp/LinkedIn/Facebook/X previews.
 */

const SITE_ORIGIN = 'https://www.beaconbridgeacademics.co.uk';
const BACKEND_ORIGIN = 'https://beaconbridge-server-production.up.railway.app';
const DEFAULT_BLOG_OG_IMAGE = `${SITE_ORIGIN}/pages/blog-hero.jpg`;

function escapeHtmlAttr(value = '') {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value = '') {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function resolveAbsoluteImage(url) {
  const clean = String(url || '').trim();
  if (!clean) return DEFAULT_BLOG_OG_IMAGE;
  if (/^https?:\/\//i.test(clean)) return clean;
  if (clean.startsWith('/') && !clean.startsWith('//') && !clean.includes('..')) {
    return `${SITE_ORIGIN}${clean}`;
  }
  return DEFAULT_BLOG_OG_IMAGE;
}

function stripInlineMd(text = '') {
  return String(text || '')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

function extractFaqSchemaItems(markdown = '') {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const faqs = [];
  let inFaq = false;
  let currentQ = null;
  let currentAnswers = [];

  const flush = () => {
    if (currentQ && currentAnswers.length > 0) {
      faqs.push({
        question: stripInlineMd(currentQ),
        answer: stripInlineMd(currentAnswers.join(' '))
      });
    }
    currentQ = null;
    currentAnswers = [];
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      flush();
      inFaq = /^(frequently asked questions|faqs?)\b/i.test(h2[1].trim());
      continue;
    }

    if (!inFaq) continue;

    const h3 = line.match(/^###\s+(.+)$/);
    if (h3) {
      flush();
      currentQ = h3[1].trim();
      continue;
    }

    if (currentQ) {
      currentAnswers.push(line.replace(/^[-*]\s+/, '').replace(/^\d+\.\s+/, ''));
    }
  }
  flush();
  return faqs;
}

function buildBlogSemanticHtml(post, rawTitle, authorName) {
  const lines = String(post.content || '').replace(/\r\n/g, '\n').split('\n');
  const htmlBlocks = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      htmlBlocks.push(`<h2>${escapeHtmlText(stripInlineMd(h2[1]))}</h2>`);
      continue;
    }
    const h3 = line.match(/^###\s+(.+)$/);
    if (h3) {
      htmlBlocks.push(`<h3>${escapeHtmlText(stripInlineMd(h3[1]))}</h3>`);
      continue;
    }
    const clean = stripInlineMd(line.replace(/^[-*>]\s+/, ''));
    if (clean) {
      htmlBlocks.push(`<p>${escapeHtmlText(clean)}</p>`);
    }
  }

  return `<div id="root" class="h-full flex flex-col"><main style="max-width:900px;margin:0 auto;padding:32px 20px;font-family:Inter,system-ui,sans-serif;color:#0f172a"><nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/blog">Blog</a></nav><article><h1>${escapeHtmlText(rawTitle)}</h1><p>By ${escapeHtmlText(authorName)} · ${escapeHtmlText(post.category || 'Academic Insights')}</p>${post.excerpt ? `<p>${escapeHtmlText(post.excerpt)}</p>` : ''}${htmlBlocks.join('')}</article></main></div>`;
}

async function fetchWithTimeout(url, timeoutMs = 4000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json, application/xml, text/html' }
    });
  } finally {
    clearTimeout(timer);
  }
}

function injectBlogSeoIntoHtml(baseHtml, post) {
  const canonicalUrl = `${SITE_ORIGIN}/blog/${encodeURIComponent(post.slug)}`;
  const rawSeoTitle = String(post.seo_title || '').trim();
  const rawTitle = String(post.title || 'Beacon Bridge Academics Blog').trim();
  const pageTitle = rawSeoTitle
    ? rawSeoTitle
    : rawTitle.includes('Beacon Bridge')
      ? rawTitle
      : `${rawTitle} | Beacon Bridge Academics`;

  const pageDesc =
    String(post.seo_description || '').trim() ||
    String(post.excerpt || '').trim() ||
    'Read UK GCSE & A-Level revision guides, study tips, and event announcements from Beacon Bridge Academics.';

  const pageKeywords =
    String(post.seo_keywords || '').trim() ||
    (Array.isArray(post.tags) && post.tags.length > 0 ? post.tags.join(', ') : '');

  const pageImage = resolveAbsoluteImage(post.flyer_image_url);
  const pageImageAlt = String(post.cover_alt || '').trim() || rawTitle;
  const authorName = String(post.author_name || 'Beacon Bridge Academics').trim();

  const graph = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_ORIGIN}/blog` },
        { '@type': 'ListItem', position: 3, name: rawTitle, item: canonicalUrl }
      ]
    },
    {
      '@type': 'BlogPosting',
      '@id': `${canonicalUrl}#article`,
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
      headline: rawTitle,
      description: pageDesc,
      image: [pageImage],
      articleSection: post.category || 'Academic Insights',
      keywords: pageKeywords || undefined,
      datePublished: post.created_at,
      dateModified: post.updated_at || post.created_at,
      author: {
        '@type': 'Person',
        name: authorName,
        jobTitle: post.author_role || undefined
      },
      publisher: {
        '@type': 'EducationalOrganization',
        '@id': `${SITE_ORIGIN}/#organization`,
        name: 'Beacon Bridge Academics',
        url: SITE_ORIGIN,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_ORIGIN}/logo.png?v=20261205`
        }
      },
      url: canonicalUrl
    }
  ];

  const faqs = extractFaqSchemaItems(post.content);
  if (faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${canonicalUrl}#faq`,
      mainEntity: faqs.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer
        }
      }))
    });
  }

  const safeJsonLd = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2).replace(
    /</g,
    '\\u003c'
  );

  const safeTitleText = escapeHtmlText(pageTitle);
  const safeTitleAttr = escapeHtmlAttr(pageTitle);
  const safeDescAttr = escapeHtmlAttr(pageDesc);
  const safeUrlAttr = escapeHtmlAttr(canonicalUrl);
  const safeImgAttr = escapeHtmlAttr(pageImage);
  const safeImgAltAttr = escapeHtmlAttr(pageImageAlt);
  const safeAuthorAttr = escapeHtmlAttr(authorName);

  let html = baseHtml;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${safeTitleText}</title>`);
  html = html.replace(
    /<meta\s+name=["']description["']\s+content=["'][^"']*["']\s*\/?>/i,
    () => `<meta name="description" content="${safeDescAttr}" />`
  );
  if (pageKeywords) {
    const safeKwAttr = escapeHtmlAttr(pageKeywords);
    html = html.replace(
      /<meta\s+name=["']keywords["']\s+content=["'][^"']*["']\s*\/?>/i,
      () => `<meta name="keywords" content="${safeKwAttr}" />`
    );
  }
  html = html.replace(
    /<meta\s+name=["']author["']\s+content=["'][^"']*["']\s*\/?>/i,
    () => `<meta name="author" content="${safeAuthorAttr}" />`
  );

  // Canonical & hreflang
  html = html.replace(
    /<link\s+rel=["']canonical["']\s+href=["'][^"']*["']\s*\/?>/i,
    () => `<link rel="canonical" href="${safeUrlAttr}" />`
  );
  html = html.replace(
    /<link\s+rel=["']alternate["']\s+hreflang=["']en-GB["']\s+href=["'][^"']*["']\s*\/?>/i,
    () => `<link rel="alternate" hreflang="en-GB" href="${safeUrlAttr}" />`
  );
  html = html.replace(
    /<link\s+rel=["']alternate["']\s+hreflang=["']x-default["']\s+href=["'][^"']*["']\s*\/?>/i,
    () => `<link rel="alternate" hreflang="x-default" href="${safeUrlAttr}" />`
  );

  // Open Graph (Article)
  html = html.replace(
    /<meta\s+property=["']og:type["']\s+content=["'][^"']*["']\s*\/?>/i,
    () => `<meta property="og:type" content="article" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:url["']\s+content=["'][^"']*["']\s*\/?>/i,
    () => `<meta property="og:url" content="${safeUrlAttr}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:title["']\s+content=["'][^"']*["']\s*\/?>/i,
    () => `<meta property="og:title" content="${safeTitleAttr}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:description["']\s+content=["'][^"']*["']\s*\/?>/i,
    () => `<meta property="og:description" content="${safeDescAttr}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:image["']\s+content=["'][^"']*["']\s*\/?>/i,
    () => `<meta property="og:image" content="${safeImgAttr}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:image:alt["']\s+content=["'][^"']*["']\s*\/?>/i,
    () => `<meta property="og:image:alt" content="${safeImgAltAttr}" />`
  );

  // Twitter Cards
  html = html.replace(
    /<meta\s+name=["']twitter:url["']\s+content=["'][^"']*["']\s*\/?>/i,
    () => `<meta name="twitter:url" content="${safeUrlAttr}" />`
  );
  html = html.replace(
    /<meta\s+name=["']twitter:title["']\s+content=["'][^"']*["']\s*\/?>/i,
    () => `<meta name="twitter:title" content="${safeTitleAttr}" />`
  );
  html = html.replace(
    /<meta\s+name=["']twitter:description["']\s+content=["'][^"']*["']\s*\/?>/i,
    () => `<meta name="twitter:description" content="${safeDescAttr}" />`
  );
  html = html.replace(
    /<meta\s+name=["']twitter:image["']\s+content=["'][^"']*["']\s*\/?>/i,
    () => `<meta name="twitter:image" content="${safeImgAttr}" />`
  );

  // Extra Open Graph Article timestamps + Schema.org JSON-LD
  const articleMeta = [
    post.created_at
      ? `<meta property="article:published_time" content="${escapeHtmlAttr(post.created_at)}" />`
      : '',
    post.updated_at || post.created_at
      ? `<meta property="article:modified_time" content="${escapeHtmlAttr(post.updated_at || post.created_at)}" />`
      : '',
    post.category
      ? `<meta property="article:section" content="${escapeHtmlAttr(post.category)}" />`
      : ''
  ]
    .filter(Boolean)
    .join('\n    ');

  const schemaTag = `${articleMeta}\n    <script type="application/ld+json" id="bb-page-schema">\n${safeJsonLd}\n    </script>`;

  if (/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i.test(html)) {
    html = html.replace(
      /<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i,
      () => schemaTag
    );
  } else {
    html = html.replace('</head>', () => `    ${schemaTag}\n  </head>`);
  }

  // Inject real article semantic HTML inside <div id="root"> for immediate Wave-1 Googlebot indexing
  const semanticBody = buildBlogSemanticHtml(post, rawTitle, authorName);
  html = html.replace(/<div\s+id=["']root["'][^>]*>[\s\S]*?<\/div>/i, () => semanticBody);

  return html;
}

export default async function middleware(request) {
  const url = new URL(request.url);
  const host = (request.headers.get('host') || url.hostname || '').toLowerCase();
  const pathname = url.pathname;

  // 1. Tutor Waitlist subdomain root -> dedicated prerendered waitlist HTML
  if (host === 'tutors.beaconbridgeacademics.co.uk' && (pathname === '/' || pathname === '')) {
    const targetUrl = new URL('/tutor-waitlist/index.html', request.url);
    return new Response(null, {
      status: 200,
      headers: {
        'x-middleware-rewrite': targetUrl.toString()
      }
    });
  }

  // 1b. Dedicated single-host sitemap for tutors.beaconbridgeacademics.co.uk
  if (host === 'tutors.beaconbridgeacademics.co.uk' && pathname === '/sitemap.xml') {
    const today = new Date().toISOString().slice(0, 10);
    const subXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://tutors.beaconbridgeacademics.co.uk/</loc>\n    <lastmod>${today}</lastmod>\n  </url>\n</urlset>\n`;
    return new Response(subXml, {
      status: 200,
      headers: {
        'content-type': 'application/xml; charset=utf-8',
        'cache-control': 'public, s-maxage=3600'
      }
    });
  }

  // 2. Dynamic XML Sitemap for main www site (static public routes + live published /blog/:slug entries)
  if (pathname === '/sitemap.xml') {
    try {
      const sitemapRes = await fetchWithTimeout(`${BACKEND_ORIGIN}/api/blog/sitemap.xml`, 4000);
      if (sitemapRes.ok) {
        const xml = await sitemapRes.text();
        if (xml.trim().startsWith('<?xml')) {
          return new Response(xml, {
            status: 200,
            headers: {
              'content-type': 'application/xml; charset=utf-8',
              'cache-control': 'public, s-maxage=300, stale-while-revalidate=3600'
            }
          });
        }
      }
    } catch {
      // Gracefully fall back to static client/public/sitemap.xml
    }
    return new Response(null, {
      status: 200,
      headers: { 'x-middleware-next': '1' }
    });
  }

  // 3. Dedicated Blog Post SEO & Social Preview Injection (/blog/:slug)
  const blogMatch = pathname.match(/^\/blog\/([a-zA-Z0-9-]+)\/?$/);
  if (blogMatch && host !== 'tutors.beaconbridgeacademics.co.uk') {
    const slug = blogMatch[1];
    try {
      const [postRes, indexRes] = await Promise.all([
        fetchWithTimeout(`${BACKEND_ORIGIN}/api/blog/${encodeURIComponent(slug)}`, 4000),
        fetchWithTimeout(new URL('/index.html', request.url).toString(), 4000)
      ]);

      if (postRes.ok && indexRes.ok) {
        const data = await postRes.json();
        const post = data?.post;
        if (data?.success && post && post.status === 'published') {
          const baseHtml = await indexRes.text();
          const finalHtml = injectBlogSeoIntoHtml(baseHtml, post);

          const headers = new Headers();
          for (const hName of [
            'x-content-type-options',
            'x-frame-options',
            'referrer-policy',
            'strict-transport-security',
            'permissions-policy',
            'content-security-policy'
          ]) {
            const val = indexRes.headers.get(hName);
            if (val) headers.set(hName, val);
          }
          headers.set('content-type', 'text/html; charset=utf-8');
          headers.set('cache-control', 'public, s-maxage=60, stale-while-revalidate=600');

          return new Response(finalHtml, { status: 200, headers });
        }
      }
    } catch {
      // Fall through cleanly to SPA shell so React handles draft preview or 404
    }
  }

  return new Response(null, {
    status: 200,
    headers: {
      'x-middleware-next': '1'
    }
  });
}

export const config = {
  matcher: ['/', '/sitemap.xml', '/blog/:path*']
};
