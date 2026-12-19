/**
 * Vercel Edge Routing & Dynamic SEO Middleware (zero dependencies, standard Web Request/Response)
 *
 * 1. Subdomain routing:
 *    - https://tutors.beaconbridgeacademics.co.uk/ -> prerendered /tutor-waitlist/index.html
 *    - https://tutors.beaconbridgeacademics.co.uk/sitemap.xml -> dedicated single-host XML sitemap
 *    - https://webinar.beaconbridgeacademics.co.uk/ -> prerendered /webinar/index.html
 *    - https://webinar.beaconbridgeacademics.co.uk/sitemap.xml -> dedicated single-host XML sitemap
 * 2. Live XML sitemap:
 *    - https://www.beaconbridgeacademics.co.uk/sitemap.xml -> dynamic Railway sitemap (all 14 static www pages + all published /blog/:slug posts)
 * 3. Live Blog Index Wave-1 HTML Injection (/blog):
 *    - Injects real <a href="/blog/:slug"> links, article cards & BlogPosting JSON-LD into /blog HTML
 *      so Googlebot discovers and follows every published post & event flyer immediately on Wave-1 crawl.
 * 4. Dedicated Blog Post SEO, Social Cards & True HTTP 404 (/blog/:slug):
 *    - Published post -> injects exact Title, Meta, Canonical, OG, Twitter, JSON-LD & <article> HTML (200 OK).
 *    - Missing post / unpublished draft -> returns real HTTP 404 + X-Robots-Tag: noindex, nofollow (eliminates Soft 404).
 * 5. True HTTP 404 on unknown URLs:
 *    - Prevents Google Soft 404 indexing penalties while preserving the branded React NotFoundPage UI.
 */

const SITE_ORIGIN = 'https://www.beaconbridgeacademics.co.uk';
const BACKEND_ORIGIN = 'https://beaconbridge-server-production.up.railway.app';
const DEFAULT_BLOG_OG_IMAGE = `${SITE_ORIGIN}/pages/blog-hero.jpg`;

const KNOWN_PUBLIC_PATHS = new Set([
  '/',
  '/about',
  '/curriculum',
  '/how-it-works',
  '/book-consultation',
  '/consultation',
  '/blog',
  '/faq',
  '/contact',
  '/apply-to-teach',
  '/tutor/apply',
  '/tutor-waitlist',
  '/webinar',
  '/webinar-pricing',
  '/ielts-registration',
  '/register/ielts',
  '/register',
  '/privacy',
  '/terms',
  '/security',
  '/payment-proof',
  '/login'
]);

const KNOWN_APP_PREFIXES = [
  '/admin',
  '/superadmin',
  '/blog-studio',
  '/blog-manager',
  '/tutor',
  '/student',
  '/parent',
  '/classroom',
  '/api',
  '/uploads',
  '/slides',
  '/assets',
  '/hero',
  '/pages',
  '/classrooms',
  '/testimonials'
];

const STATIC_FILE_EXT_RE = /\.(?:html?|js|mjs|css|map|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|eot|json|xml|txt|pdf|webmanifest|mp4|webm)$/i;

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

function injectBlogIndexIntoHtml(baseHtml, posts) {
  const published = (Array.isArray(posts) ? posts : []).filter((p) => p && p.slug && p.status === 'published');
  if (published.length === 0) return baseHtml;

  const listHtml = published
    .slice(0, 30)
    .map((p) => {
      const href = `/blog/${encodeURIComponent(p.slug)}`;
      const desc = escapeHtmlText(p.excerpt || p.seo_description || '');
      const cat = escapeHtmlText(p.type === 'flyer' ? 'Event Flyer' : p.category || 'Academic Insights');
      return `<article style="margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid #e2e8f0"><p style="font-size:12px;font-weight:700;color:#050167;margin:0 0 4px">${cat}</p><h2 style="font-size:20px;font-weight:800;margin:0 0 6px"><a href="${href}">${escapeHtmlText(p.title)}</a></h2>${desc ? `<p style="font-size:14px;color:#334155;margin:0">${desc}</p>` : ''}</article>`;
    })
    .join('');

  const semanticBlogIndex = `<div id="root" class="h-full flex flex-col"><main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:Inter,system-ui,sans-serif;color:#0f172a"><header style="margin-bottom:24px"><p style="font-weight:800;color:#050167;margin:0 0 8px">Beacon Bridge Academics</p><nav aria-label="Primary navigation" style="font-size:14px;line-height:1.8"><a href="/">Home</a> · <a href="/about">About Us</a> · <a href="/curriculum">Curriculum</a> · <a href="/how-it-works">How It Works</a> · <a href="/book-consultation">Book Free Consultation</a> · <a href="/blog">Blog</a> · <a href="/faq">FAQ</a> · <a href="/apply-to-teach">Apply to Teach</a> · <a href="/contact">Contact Us</a></nav></header><section><h1 style="font-size:32px;font-weight:900;color:#001f3f;margin:0 0 12px">Academic Insights, Revision Blueprints &amp; Event Flyers</h1><p style="font-size:16px;line-height:1.7;color:#334155;margin:0 0 24px">Practical UK GCSE &amp; A-Level revision guides, parent advice, exam techniques, and upcoming academic workshops curated by Beacon Bridge Academics specialist educators.</p>${listHtml}</section></main></div>`;

  const blogGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Blog',
        '@id': `${SITE_ORIGIN}/blog#blog`,
        url: `${SITE_ORIGIN}/blog`,
        name: 'Beacon Bridge Academics Educational Insights & Event Flyers',
        description:
          'Expert academic insights, GCSE & A-Level revision blueprints, and event flyers from UK curriculum specialists.',
        publisher: {
          '@type': 'EducationalOrganization',
          '@id': `${SITE_ORIGIN}/#organization`,
          name: 'Beacon Bridge Academics',
          url: SITE_ORIGIN
        },
        blogPost: published.slice(0, 30).map((art) => ({
          '@type': 'BlogPosting',
          headline: art.title,
          description: art.seo_description || art.excerpt || '',
          image: resolveAbsoluteImage(art.flyer_image_url),
          author: {
            '@type': 'Person',
            name: art.author_name || 'Beacon Bridge Academics'
          },
          datePublished: art.created_at,
          dateModified: art.updated_at || art.created_at,
          url: `${SITE_ORIGIN}/blog/${encodeURIComponent(art.slug)}`
        }))
      }
    ]
  };

  const safeJsonLd = JSON.stringify(blogGraph, null, 2).replace(/</g, '\\u003c');
  let html = baseHtml.replace(/<div\s+id=["']root["'][^>]*>[\s\S]*?<\/div>/i, () => semanticBlogIndex);
  if (/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i.test(html)) {
    html = html.replace(
      /<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i,
      () => `<script type="application/ld+json" id="bb-page-schema">\n${safeJsonLd}\n    </script>`
    );
  }
  return html;
}

function buildNotFoundHtml(baseHtml, title = 'Page Not Found (404) | Beacon Bridge Academics') {
  let html = baseHtml;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtmlText(title)}</title>`);
  html = html.replace(
    /<meta\s+name=["']robots["']\s+content=["'][^"']*["']\s*\/?>/i,
    () => '<meta name="robots" content="noindex, nofollow" />'
  );
  html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, '');
  html = html.replace(
    /<div\s+id=["']root["'][^>]*>[\s\S]*?<\/div>/i,
    () =>
      `<div id="root" class="h-full flex flex-col"><main style="max-width:720px;margin:48px auto;padding:24px;font-family:Inter,system-ui,sans-serif;color:#0f172a"><h1>Page Not Found (404)</h1><p>The page you requested could not be found on Beacon Bridge Academics.</p><p><a href="/">Return to Home</a> · <a href="/curriculum">Curriculum</a> · <a href="/blog">Academic Blog</a></p></main></div>`
  );
  return html;
}

function copySecurityHeaders(sourceRes) {
  const headers = new Headers();
  for (const hName of [
    'x-content-type-options',
    'x-frame-options',
    'referrer-policy',
    'strict-transport-security',
    'permissions-policy',
    'content-security-policy'
  ]) {
    const val = sourceRes.headers.get(hName);
    if (val) headers.set(hName, val);
  }
  return headers;
}

async function fetchWithTimeout(url, timeoutMs = 4000, extraHeaders = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json, application/xml, text/html',
        ...extraHeaders
      }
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
  // Never intercept non-GET/HEAD requests or internal subrequests initiated by this middleware (prevents recursion)
  if (
    (request.method !== 'GET' && request.method !== 'HEAD') ||
    request.headers.get('x-bb-mw-internal') === '1'
  ) {
    return new Response(null, {
      status: 200,
      headers: { 'x-middleware-next': '1' }
    });
  }

  const url = new URL(request.url);
  const host = (request.headers.get('host') || url.hostname || '').toLowerCase();
  const pathname = url.pathname;
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';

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
    const subXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://tutors.beaconbridgeacademics.co.uk/</loc>\n    <lastmod>2026-12-10</lastmod>\n  </url>\n</urlset>\n`;
    return new Response(subXml, {
      status: 200,
      headers: {
        'content-type': 'application/xml; charset=utf-8',
        'cache-control': 'public, s-maxage=3600'
      }
    });
  }

  // 1c. Webinar Tuition & Enrolment Planner subdomain root -> dedicated prerendered /webinar/index.html
  if (host === 'webinar.beaconbridgeacademics.co.uk' && (pathname === '/' || pathname === '')) {
    const targetUrl = new URL('/webinar/index.html', request.url);
    return new Response(null, {
      status: 200,
      headers: {
        'x-middleware-rewrite': targetUrl.toString()
      }
    });
  }

  // 1d. Dedicated single-host sitemap for webinar.beaconbridgeacademics.co.uk
  if (host === 'webinar.beaconbridgeacademics.co.uk' && pathname === '/sitemap.xml') {
    const subXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://webinar.beaconbridgeacademics.co.uk/</loc>\n    <lastmod>2026-12-19</lastmod>\n  </url>\n</urlset>\n`;
    return new Response(subXml, {
      status: 200,
      headers: {
        'content-type': 'application/xml; charset=utf-8',
        'cache-control': 'public, s-maxage=3600'
      }
    });
  }

  const isDedicatedSubdomain =
    host === 'tutors.beaconbridgeacademics.co.uk' || host === 'webinar.beaconbridgeacademics.co.uk';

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

  // Fast-pass all static asset files, system files, and known private portal prefixes
  if (
    STATIC_FILE_EXT_RE.test(pathname) ||
    KNOWN_APP_PREFIXES.some((prefix) => normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`))
  ) {
    return new Response(null, {
      status: 200,
      headers: { 'x-middleware-next': '1' }
    });
  }

  // 3. Live Blog Index Wave-1 HTML Injection (/blog) — guarantees Googlebot sees links to every published article
  if (normalizedPath === '/blog' && !isDedicatedSubdomain) {
    try {
      const [postsRes, blogIndexRes] = await Promise.all([
        fetchWithTimeout(`${BACKEND_ORIGIN}/api/blog`, 3500),
        fetchWithTimeout(new URL('/blog/index.html', request.url).toString(), 3500, { 'x-bb-mw-internal': '1' })
      ]);
      if (postsRes.ok && blogIndexRes.ok) {
        const data = await postsRes.json();
        const posts = Array.isArray(data?.posts) ? data.posts : [];
        if (posts.length > 0) {
          const baseHtml = await blogIndexRes.text();
          const finalHtml = injectBlogIndexIntoHtml(baseHtml, posts);
          const headers = copySecurityHeaders(blogIndexRes);
          headers.set('content-type', 'text/html; charset=utf-8');
          headers.set('cache-control', 'public, s-maxage=60, stale-while-revalidate=600');
          return new Response(finalHtml, { status: 200, headers });
        }
      }
    } catch {
      // Fall through cleanly to static prerendered /blog/index.html
    }
    return new Response(null, {
      status: 200,
      headers: { 'x-middleware-next': '1' }
    });
  }

  // 4. Dedicated Blog Post SEO, Social Preview & True HTTP 404 (/blog/:slug)
  const blogMatch = normalizedPath.match(/^\/blog\/([a-zA-Z0-9-]+)$/);
  if (blogMatch && !isDedicatedSubdomain) {
    const slug = blogMatch[1];
    try {
      const [postRes, indexRes] = await Promise.all([
        fetchWithTimeout(`${BACKEND_ORIGIN}/api/blog/${encodeURIComponent(slug)}`, 4000),
        fetchWithTimeout(new URL('/index.html', request.url).toString(), 4000, { 'x-bb-mw-internal': '1' })
      ]);

      if (postRes.ok && indexRes.ok) {
        const data = await postRes.json();
        const post = data?.post;
        if (data?.success && post && post.status === 'published') {
          const baseHtml = await indexRes.text();
          const finalHtml = injectBlogSeoIntoHtml(baseHtml, post);
          const headers = copySecurityHeaders(indexRes);
          headers.set('content-type', 'text/html; charset=utf-8');
          headers.set('cache-control', 'public, s-maxage=60, stale-while-revalidate=600');
          return new Response(finalHtml, { status: 200, headers });
        }
      }

      // Article genuinely does not exist (404 from API) -> return real HTTP 404 + noindex (eliminates Soft 404!)
      if (postRes.status === 404 && indexRes.ok) {
        const baseHtml = await indexRes.text();
        const notFoundHtml = buildNotFoundHtml(baseHtml, 'Article Not Found (404) | Beacon Bridge Academics');
        const headers = copySecurityHeaders(indexRes);
        headers.set('content-type', 'text/html; charset=utf-8');
        headers.set('x-robots-tag', 'noindex, nofollow');
        headers.set('cache-control', 'public, s-maxage=30');
        return new Response(notFoundHtml, { status: 404, headers });
      }
    } catch {
      // Fall through cleanly to SPA shell on transient backend timeout
    }
    return new Response(null, {
      status: 200,
      headers: { 'x-middleware-next': '1' }
    });
  }

  // 5. Known public routes -> continue directly to prerendered static HTML
  if (KNOWN_PUBLIC_PATHS.has(normalizedPath)) {
    return new Response(null, {
      status: 200,
      headers: { 'x-middleware-next': '1' }
    });
  }

  // 6. Unknown public URL on www host -> return real HTTP 404 + noindex (prevents Soft 404 penalties!)
  if (!isDedicatedSubdomain) {
    try {
      const indexRes = await fetchWithTimeout(new URL('/index.html', request.url).toString(), 3500, { 'x-bb-mw-internal': '1' });
      if (indexRes.ok) {
        const baseHtml = await indexRes.text();
        const notFoundHtml = buildNotFoundHtml(baseHtml);
        const headers = copySecurityHeaders(indexRes);
        headers.set('content-type', 'text/html; charset=utf-8');
        headers.set('x-robots-tag', 'noindex, nofollow');
        headers.set('cache-control', 'public, s-maxage=60');
        return new Response(notFoundHtml, { status: 404, headers });
      }
    } catch {
      // fall through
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
  matcher: [
    '/((?!api/|uploads/|slides/|assets/|hero/|pages/|classrooms/|testimonials/|_vercel/|favicon|logo|android-chrome|apple-touch-icon|site\\.webmanifest|robots\\.txt).*)'
  ]
};
