import { store } from '../database/store.js';
import { isSafeUrl, clampText, pickFields, stripDangerousInput } from '../utils/validators.js';

const BLOG_EDITABLE_FIELDS = [
  'title', 'slug', 'category', 'type', 'excerpt', 'content',
  'flyer_image_url', 'cover_alt', 'seo_title', 'seo_description', 'seo_keywords',
  'show_toc', 'author_name', 'author_role', 'read_time', 'tags', 'status', 'featured'
];
const VALID_BLOG_TYPES = new Set(['article', 'flyer']);
const VALID_BLOG_STATUSES = new Set(['published', 'draft']);

const STATIC_SITEMAP_ROUTES = [
  'https://www.beaconbridgeacademics.co.uk/',
  'https://www.beaconbridgeacademics.co.uk/about',
  'https://www.beaconbridgeacademics.co.uk/curriculum',
  'https://www.beaconbridgeacademics.co.uk/how-it-works',
  'https://www.beaconbridgeacademics.co.uk/book-consultation',
  'https://www.beaconbridgeacademics.co.uk/apply-to-teach',
  'https://www.beaconbridgeacademics.co.uk/ielts-registration',
  'https://www.beaconbridgeacademics.co.uk/register',
  'https://www.beaconbridgeacademics.co.uk/blog',
  'https://www.beaconbridgeacademics.co.uk/faq',
  'https://www.beaconbridgeacademics.co.uk/contact',
  'https://www.beaconbridgeacademics.co.uk/privacy',
  'https://www.beaconbridgeacademics.co.uk/terms',
  'https://www.beaconbridgeacademics.co.uk/security'
];

const escapeXml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const formatIsoDate = (value) => {
  try {
    const d = value ? new Date(value) : new Date();
    if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
    return d.toISOString().slice(0, 10);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
};

const STATIC_SITE_LASTMOD = (process.env.SITEMAP_STATIC_LASTMOD || '2026-12-10').trim();

export const getDynamicSitemap = async (req, res, next) => {
  try {
    const publishedPosts = await store.getBlogPosts({ status: 'published' });

    // Compute genuine latest blog modification date instead of faking today's date on unchanged pages
    let latestBlogMod = STATIC_SITE_LASTMOD;
    for (const p of publishedPosts) {
      const mod = formatIsoDate(p.updated_at || p.created_at);
      if (mod > latestBlogMod) latestBlogMod = mod;
    }

    const staticEntries = STATIC_SITEMAP_ROUTES.map((loc) => {
      const isBlogOrHome =
        loc === 'https://www.beaconbridgeacademics.co.uk/' ||
        loc === 'https://www.beaconbridgeacademics.co.uk/blog';
      const lastmod = isBlogOrHome ? latestBlogMod : STATIC_SITE_LASTMOD;
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`;
    });

    const blogEntries = publishedPosts
      .filter((p) => p.slug && typeof p.slug === 'string')
      .map((p) => {
        const loc = `https://www.beaconbridgeacademics.co.uk/blog/${encodeURIComponent(p.slug)}`;
        const lastmod = formatIsoDate(p.updated_at || p.created_at);
        return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`;
      });

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
      ...staticEntries,
      ...blogEntries
    ].join('\n')}\n</urlset>\n`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).send(xml);
  } catch (err) {
    next(err);
  }
};

const isBlogEditor = (user) =>
  Boolean(user && (user.role === 'superadmin' || user.role === 'admin' || user.role === 'blog_manager'));

export const getBlogPosts = async (req, res, next) => {
  try {
    const { category, type, status, search } = req.query;
    const effectiveStatus = isBlogEditor(req.user) ? (status || 'all') : 'published';

    let posts = await store.getBlogPosts({ category, type, status: effectiveStatus });

    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      posts = posts.filter(
        (p) =>
          (p.title && p.title.toLowerCase().includes(q)) ||
          (p.excerpt && p.excerpt.toLowerCase().includes(q)) ||
          (p.seo_keywords && p.seo_keywords.toLowerCase().includes(q)) ||
          (p.author_name && p.author_name.toLowerCase().includes(q)) ||
          (p.category && p.category.toLowerCase().includes(q)) ||
          (Array.isArray(p.tags) && p.tags.some((t) => String(t).toLowerCase().includes(q)))
      );
    }

    res.status(200).json({ success: true, count: posts.length, posts });
  } catch (err) {
    next(err);
  }
};

export const getBlogPost = async (req, res, next) => {
  try {
    const rawParam = String(req.params.idOrSlug || '').trim().replace(/^\/+|\/+$/g, '');
    let post = await store.getBlogPostBySlug(rawParam.toLowerCase());
    if (!post) post = await store.getBlogPostById(rawParam);

    if (!post || (post.status !== 'published' && !isBlogEditor(req.user))) {
      return res.status(404).json({ success: false, message: 'Blog post or flyer not found.' });
    }

    const relatedPosts = await store.getRelatedBlogPosts(post.id, post.category, 3);

    res.status(200).json({ success: true, post, relatedPosts });
  } catch (err) {
    next(err);
  }
};

export const createBlogPost = async (req, res, next) => {
  try {
    const {
      title, slug, category, type = 'article', excerpt, content,
      flyer_image_url, cover_alt, seo_title, seo_description, seo_keywords,
      show_toc = true, author_name, author_role, read_time, tags,
      status = 'published', featured = false
    } = req.body || {};

    const cleanTitle = clampText(title || '', 240);
    if (!cleanTitle) {
      return res.status(400).json({ success: false, message: 'Post title is required.' });
    }
    if (!VALID_BLOG_TYPES.has(type)) {
      return res.status(400).json({ success: false, message: 'Invalid post type.' });
    }
    if (!VALID_BLOG_STATUSES.has(status)) {
      return res.status(400).json({ success: false, message: 'Invalid post status.' });
    }
    if (flyer_image_url && !isSafeUrl(flyer_image_url, { allowRelative: true, allowEmpty: true })) {
      return res.status(400).json({ success: false, message: 'Invalid cover or flyer image URL.' });
    }

    const sanitizedContent = stripDangerousInput(clampText(content || '', 60000));

    const newPost = await store.createBlogPost({
      title: cleanTitle,
      slug: slug ? clampText(slug, 180) : undefined,
      category: clampText(category || 'GCSE Mastery', 100),
      type,
      excerpt: clampText(excerpt || '', 1000),
      content: sanitizedContent,
      flyer_image_url: flyer_image_url ? String(flyer_image_url).trim() : '',
      cover_alt: clampText(cover_alt || '', 240),
      seo_title: clampText(seo_title || '', 240),
      seo_description: clampText(seo_description || '', 320),
      seo_keywords: clampText(seo_keywords || '', 400),
      show_toc: show_toc !== false,
      author_name: clampText(author_name || req.user?.full_name || 'Beacon Bridge Academics', 120),
      author_role: clampText(author_role || 'Curriculum Lead', 120),
      read_time: clampText(read_time || '', 50),
      tags,
      status,
      featured: Boolean(featured)
    });

    const io = req.app.get('io');
    if (io && newPost.status === 'published') {
      io.emit('blog:created', newPost);
      io.emit('blog:changed', { action: 'create', post: newPost });
    }

    await store.logAudit({
      user_id: req.user?.id || null,
      action: 'BLOG_POST_CREATED',
      entity_type: 'BLOG',
      entity_id: newPost.id,
      details: { title: newPost.title, slug: newPost.slug, status: newPost.status, role: req.user?.role }
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message:
        newPost.status === 'draft'
          ? `${newPost.type === 'flyer' ? 'Flyer' : 'Article'} saved as Draft.`
          : `${newPost.type === 'flyer' ? 'Flyer' : 'Article'} published successfully.`,
      post: newPost
    });
  } catch (err) {
    next(err);
  }
};

export const updateBlogPost = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = pickFields(req.body, BLOG_EDITABLE_FIELDS);

    if (updates.title !== undefined) {
      updates.title = clampText(updates.title || '', 240);
      if (!updates.title) {
        return res.status(400).json({ success: false, message: 'Post title cannot be empty.' });
      }
    }
    if (updates.type && !VALID_BLOG_TYPES.has(updates.type)) {
      return res.status(400).json({ success: false, message: 'Invalid post type.' });
    }
    if (updates.status && !VALID_BLOG_STATUSES.has(updates.status)) {
      return res.status(400).json({ success: false, message: 'Invalid post status.' });
    }
    if (updates.flyer_image_url !== undefined) {
      if (updates.flyer_image_url && !isSafeUrl(updates.flyer_image_url, { allowRelative: true, allowEmpty: true })) {
        return res.status(400).json({ success: false, message: 'Invalid cover or flyer image URL.' });
      }
      updates.flyer_image_url = String(updates.flyer_image_url || '').trim();
    }
    if (updates.excerpt !== undefined) updates.excerpt = clampText(updates.excerpt || '', 1000);
    if (updates.content !== undefined) updates.content = stripDangerousInput(clampText(updates.content || '', 60000));
    if (updates.cover_alt !== undefined) updates.cover_alt = clampText(updates.cover_alt || '', 240);
    if (updates.seo_title !== undefined) updates.seo_title = clampText(updates.seo_title || '', 240);
    if (updates.seo_description !== undefined) updates.seo_description = clampText(updates.seo_description || '', 320);
    if (updates.seo_keywords !== undefined) updates.seo_keywords = clampText(updates.seo_keywords || '', 400);
    if (updates.author_name !== undefined) updates.author_name = clampText(updates.author_name || '', 120);
    if (updates.author_role !== undefined) updates.author_role = clampText(updates.author_role || '', 120);
    if (updates.read_time !== undefined) updates.read_time = clampText(updates.read_time || '', 50);
    if (updates.category !== undefined) updates.category = clampText(updates.category || 'GCSE Mastery', 100);
    if (updates.slug !== undefined) updates.slug = clampText(updates.slug || '', 180);

    const updatedPost = await store.updateBlogPost(id, updates);
    if (!updatedPost) {
      return res.status(404).json({ success: false, message: 'Post not found to update.' });
    }

    const io = req.app.get('io');
    if (io) {
      if (updatedPost.status === 'published') {
        io.emit('blog:updated', updatedPost);
        io.emit('blog:changed', { action: 'update', post: updatedPost });
      } else {
        // Never leak draft content over public socket broadcast; notify clients to refresh published list
        io.emit('blog:changed', { action: 'update', id: updatedPost.id, status: 'draft' });
      }
    }

    await store.logAudit({
      user_id: req.user?.id || null,
      action: 'BLOG_POST_UPDATED',
      entity_type: 'BLOG',
      entity_id: updatedPost.id,
      details: { title: updatedPost.title, slug: updatedPost.slug, status: updatedPost.status, role: req.user?.role }
    }).catch(() => {});

    res.status(200).json({ success: true, message: 'Post updated successfully.', post: updatedPost });
  } catch (err) {
    next(err);
  }
};

export const deleteBlogPost = async (req, res, next) => {
  try {
    const { id } = req.params;
    await store.deleteBlogPost(id);

    const io = req.app.get('io');
    if (io) {
      io.emit('blog:deleted', { id });
      io.emit('blog:changed', { action: 'delete', id });
    }

    await store.logAudit({
      user_id: req.user?.id || null,
      action: 'BLOG_POST_DELETED',
      entity_type: 'BLOG',
      entity_id: id,
      details: { role: req.user?.role }
    }).catch(() => {});

    res.status(200).json({ success: true, message: 'Post deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
