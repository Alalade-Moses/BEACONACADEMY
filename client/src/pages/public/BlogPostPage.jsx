import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { SEO } from '../../components/common/SEO';
import { BASE_URL } from '../../seo/seoConfig';
import {
  BlogContentRenderer,
  extractHeadings,
  extractFaqItems,
  resolveBlogImageUrl,
  estimateReadTime
} from '../../utils/blogMarkdown';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Copy,
  List,
  Megaphone,
  MessageCircle,
  Share2,
  Tag,
  AlertTriangle,
  ExternalLink
} from 'lucide-react';

export const BlogPostPage = () => {
  const { slug } = useParams();
  const { user } = useAuth();
  const manageBlogPath = user?.role === 'blog_manager' ? '/blog-studio' : '/admin/blog';
  const [post, setPost] = useState(null);
  const [relatedPosts, setRelatedPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);
  const [zoomFlyer, setZoomFlyer] = useState(false);

  useEffect(() => {
    let active = true;
    const loadPost = async () => {
      setLoading(true);
      setNotFound(false);
      try {
        const res = await api.get(`/blog/${encodeURIComponent(slug || '')}`);
        if (!active) return;
        if (res.data?.success && res.data?.post) {
          setPost(res.data.post);
          setRelatedPosts(Array.isArray(res.data.relatedPosts) ? res.data.relatedPosts : []);
        } else {
          setPost(null);
          setNotFound(true);
        }
      } catch {
        if (!active) return;
        setPost(null);
        setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadPost();
    return () => {
      active = false;
    };
  }, [slug]);

  const headings = useMemo(() => (post ? extractHeadings(post.content) : []), [post]);
  const faqItems = useMemo(() => (post ? extractFaqItems(post.content) : []), [post]);

  const isFlyer = post?.type === 'flyer';
  const showToc = Boolean(post && !isFlyer && post.show_toc !== false && headings.length >= 2);
  const pageUrl = `${BASE_URL}/blog/${post?.slug || slug || ''}`;
  const coverImageSrc = resolveBlogImageUrl(post?.flyer_image_url);
  const coverImageAbsolute = resolveBlogImageUrl(post?.flyer_image_url, { absolute: true });
  const seoTitle = post?.seo_title?.trim() || post?.title || 'Article Not Found';
  const seoDescription =
    post?.seo_description?.trim() ||
    post?.excerpt?.trim() ||
    'Read UK GCSE & A-Level revision guides, study tips, and event announcements from Beacon Bridge Academics.';
  const seoKeywords =
    post?.seo_keywords?.trim() ||
    (Array.isArray(post?.tags) && post.tags.length > 0 ? post.tags.join(', ') : null);

  const structuredData = useMemo(() => {
    if (!post) return null;

    const graph = [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: `${BASE_URL}/blog` },
          { '@type': 'ListItem', position: 3, name: post.title, item: pageUrl }
        ]
      },
      {
        '@type': 'BlogPosting',
        '@id': `${pageUrl}#article`,
        mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
        headline: post.title,
        description: seoDescription,
        image: [coverImageAbsolute],
        articleSection: post.category || 'Academic Insights',
        keywords: seoKeywords || undefined,
        datePublished: post.created_at,
        dateModified: post.updated_at || post.created_at,
        author: {
          '@type': 'Person',
          name: post.author_name || 'Beacon Bridge Academics',
          jobTitle: post.author_role || undefined
        },
        publisher: {
          '@type': 'EducationalOrganization',
          '@id': `${BASE_URL}/#organization`,
          name: 'Beacon Bridge Academics',
          url: BASE_URL,
          logo: {
            '@type': 'ImageObject',
            url: `${BASE_URL}/logo.png?v=20261205`
          }
        },
        url: pageUrl
      }
    ];

    if (faqItems.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        '@id': `${pageUrl}#faq`,
        mainEntity: faqItems.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer
          }
        }))
      });
    }

    return {
      '@context': 'https://schema.org',
      '@graph': graph
    };
  }, [post, pageUrl, seoDescription, coverImageAbsolute, seoKeywords, faqItems]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(pageUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback for older browsers
      const input = document.createElement('input');
      input.value = pageUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleTocJump = (e, id) => {
    e.preventDefault();
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.replaceState(null, '', `#${id}`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] bg-slate-50 flex items-center justify-center px-4">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-[#050167] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-600">Loading publication...</p>
        </div>
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="min-h-[70vh] bg-slate-50 flex items-center justify-center px-4 py-20">
        <SEO
          title="Article Not Found | Beacon Bridge Academics"
          description="The requested blog article or event flyer could not be found."
          canonicalPath={`/blog/${slug || ''}`}
          robots="noindex, nofollow"
        />
        <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-[#050167]/10 text-[#050167] flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-black text-slate-900">Publication Not Found</h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            This article or event flyer may have been moved, renamed, or is still a private draft.
          </p>
          <Link
            to="/blog"
            className="mt-6 inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#050167] hover:bg-[#001f3f] text-[#40ffa7] font-bold text-sm transition-all shadow-md"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Articles &amp; Flyers</span>
          </Link>
        </div>
      </div>
    );
  }

  const publishedDate = new Date(post.created_at).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  const updatedDate = post.updated_at
    ? new Date(post.updated_at).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      })
    : null;
  const readTimeLabel = post.read_time || estimateReadTime(post.content, post.type);
  const shareText = encodeURIComponent(post.title);
  const shareUrlEncoded = encodeURIComponent(pageUrl);

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <SEO
        title={seoTitle}
        exactTitle={Boolean(post.seo_title && post.seo_title.trim())}
        description={seoDescription}
        keywords={seoKeywords}
        canonicalPath={`/blog/${post.slug}`}
        ogType="article"
        ogImage={coverImageAbsolute}
        ogImageAlt={post.cover_alt || post.title}
        articlePublishedTime={post.created_at}
        articleModifiedTime={post.updated_at || post.created_at}
        articleSection={post.category}
        robots={
          post.status === 'published'
            ? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
            : 'noindex, nofollow'
        }
        schemaJson={structuredData}
      />

      {/* Admin Draft Preview Banner */}
      {post.status !== 'published' && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-3">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-amber-900">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>DRAFT PREVIEW — This page is hidden from Google and public visitors until you set its status to Published.</span>
            </div>
            <Link
              to={manageBlogPath}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition-colors"
            >
              {user?.role === 'blog_manager' ? 'Manage in Blog Studio' : 'Manage in Admin CMS'}
            </Link>
          </div>
        </div>
      )}

      {/* Top Breadcrumb Bar */}
      <div className="bg-white border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-medium text-slate-500 overflow-x-auto">
            <Link to="/" className="hover:text-[#050167] transition-colors whitespace-nowrap">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <Link to="/blog" className="hover:text-[#050167] transition-colors whitespace-nowrap">
              Blog
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-slate-700 font-semibold truncate max-w-[220px] sm:max-w-md">
              {post.title}
            </span>
          </nav>

          <Link
            to="/blog"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#050167] hover:underline shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Publications</span>
          </Link>
        </div>
      </div>

      {/* ================================================================= */}
      {/* LAYOUT A: DEDICATED EVENT FLYER PAGE                              */}
      {/* ================================================================= */}
      {isFlyer ? (
        <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
          <div className="bg-white rounded-3xl border border-purple-200 shadow-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
            {/* Poster Left */}
            <div className="lg:col-span-6 bg-slate-950 flex items-center justify-center p-4 sm:p-8 relative">
              <img
                src={coverImageSrc}
                alt={post.cover_alt || post.title}
                onClick={() => setZoomFlyer(true)}
                className="w-full h-auto max-h-[720px] object-contain rounded-2xl cursor-zoom-in shadow-2xl"
              />
              <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 bg-purple-600 text-white text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full shadow-lg">
                <Megaphone className="w-3.5 h-3.5" />
                Official Event Flyer
              </span>
            </div>

            {/* Event Info Right */}
            <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <span className="px-3 py-1 rounded-full bg-purple-100 text-purple-800 text-xs font-bold uppercase tracking-wider">
                    {post.category || 'Announcements & Events'}
                  </span>
                  <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {publishedDate}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-4xl font-black text-[#001f3f] tracking-tight leading-tight">
                  {post.title}
                </h1>

                {post.excerpt && (
                  <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed font-medium">
                    {post.excerpt}
                  </p>
                )}

                <div className="mt-6 pt-6 border-t border-slate-100">
                  <BlogContentRenderer content={post.content} />
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-100 space-y-4">
                <Link
                  to="/book-consultation"
                  className="w-full py-3.5 px-6 rounded-2xl bg-[#050167] hover:bg-[#001f3f] text-[#40ffa7] font-black text-sm transition-all shadow-lg flex items-center justify-center gap-2"
                >
                  <span>Book Free Consultation Regarding This Event</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                {/* Share Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <span className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5" />
                    Share this flyer:
                  </span>
                  <div className="flex items-center gap-2">
                    <a
                      href={`https://wa.me/?text=${shareText}%20${shareUrlEncoded}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition-colors"
                    >
                      WhatsApp
                    </a>
                    <a
                      href={`https://www.linkedin.com/sharing/share-offsite/?url=${shareUrlEncoded}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-colors"
                    >
                      LinkedIn
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied!' : 'Copy Link'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {zoomFlyer && (
            <div
              onClick={() => setZoomFlyer(false)}
              className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
            >
              <img
                src={coverImageSrc}
                alt={post.cover_alt || post.title}
                className="max-w-full max-h-[92vh] object-contain rounded-2xl shadow-2xl"
              />
            </div>
          )}
        </main>
      ) : (
        /* ================================================================= */
        /* LAYOUT B: FULL EDITORIAL SEO ARTICLE PAGE                         */
        /* ================================================================= */
        <article className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
          {/* Article Header */}
          <header className="max-w-4xl mx-auto text-left sm:text-center">
            <div className="inline-flex flex-wrap items-center gap-2 mb-4">
              <span className="px-3.5 py-1 rounded-full bg-[#050167] text-[#40ffa7] text-xs font-black uppercase tracking-wider">
                {post.category || 'Academic Insights'}
              </span>
              {post.featured && (
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                  Featured Guide
                </span>
              )}
            </div>

            {/* Single Page-Level Main Headline (<h1>) */}
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#001f3f] tracking-tight leading-[1.15]">
              {post.title}
            </h1>

            {post.excerpt && (
              <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed max-w-3xl mx-auto">
                {post.excerpt}
              </p>
            )}

            {/* Author & Meta Bar */}
            <div className="mt-6 pt-5 border-t border-slate-200/80 flex flex-wrap items-center sm:justify-center gap-x-6 gap-y-3 text-xs sm:text-sm text-slate-600">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#050167] text-[#40ffa7] font-black flex items-center justify-center text-sm shadow-sm">
                  {(post.author_name || 'B').charAt(0).toUpperCase()}
                </div>
                <div className="text-left">
                  <p className="font-bold text-slate-900 leading-tight">{post.author_name || 'Beacon Bridge Academics'}</p>
                  <p className="text-[11px] text-slate-500">{post.author_role || 'UK Curriculum Specialist'}</p>
                </div>
              </div>

              <span className="hidden sm:inline text-slate-300">•</span>

              <span className="inline-flex items-center gap-1.5 font-medium">
                <Calendar className="w-4 h-4 text-[#050167]" />
                <time dateTime={post.created_at}>{publishedDate}</time>
              </span>

              <span className="hidden sm:inline text-slate-300">•</span>

              <span className="inline-flex items-center gap-1.5 font-medium">
                <Clock className="w-4 h-4 text-[#050167]" />
                <span>{readTimeLabel}</span>
              </span>
            </div>
          </header>

          {/* Hero Cover Image */}
          <div className="max-w-4xl mx-auto mt-8">
            <div className="rounded-3xl overflow-hidden border border-slate-200 shadow-lg bg-slate-900 aspect-[16/9] max-h-[460px] w-full">
              <img
                src={coverImageSrc}
                alt={post.cover_alt || post.title}
                className="w-full h-full object-cover"
                loading="eager"
                fetchPriority="high"
              />
            </div>
            {post.cover_alt && (
              <p className="mt-2 text-center text-xs text-slate-500">{post.cover_alt}</p>
            )}
          </div>

          {/* Main Reading Grid: Sticky ToC Sidebar (desktop) + Article Body */}
          <div className={`mt-10 grid grid-cols-1 ${showToc ? 'lg:grid-cols-12' : ''} gap-8 items-start`}>
            {/* Desktop Sticky Table of Contents */}
            {showToc && (
              <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-24">
                <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#050167] pb-3 border-b border-slate-100">
                    <List className="w-4 h-4" />
                    <span>In this guide</span>
                  </div>
                  <nav aria-label="Table of contents" className="mt-3">
                    <ul className="space-y-1.5">
                      {headings.map((h) => (
                        <li key={h.id}>
                          <a
                            href={`#${h.id}`}
                            onClick={(e) => handleTocJump(e, h.id)}
                            className="block text-xs font-medium text-slate-600 hover:text-[#050167] hover:bg-slate-50 rounded-lg px-2.5 py-1.5 transition-colors leading-snug"
                          >
                            {h.text}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </nav>

                  {/* Mini Sidebar CTA */}
                  <div className="mt-5 pt-4 border-t border-slate-100">
                    <p className="text-xs font-bold text-[#001f3f]">Need tailored GCSE or A-Level support?</p>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                      Book a free 20-minute diagnostic with our academic advisors.
                    </p>
                    <Link
                      to="/book-consultation"
                      className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#050167] hover:bg-[#001f3f] text-[#40ffa7] font-bold text-xs transition-colors"
                    >
                      <span>Book Free Consultation</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </aside>
            )}

            {/* Main Article Column */}
            <div className={showToc ? 'lg:col-span-8 xl:col-span-9' : 'max-w-4xl mx-auto w-full'}>
              <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm px-6 py-8 sm:px-10 sm:py-12">
                {/* Mobile / Tablet Inline "In this guide" Box */}
                {showToc && (
                  <div className="lg:hidden mb-8 rounded-2xl bg-[#f4f7fc] border border-[#050167]/15 p-5">
                    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#050167] mb-3">
                      <List className="w-4 h-4" />
                      <span>In this guide</span>
                    </div>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {headings.map((h) => (
                        <li key={h.id}>
                          <a
                            href={`#${h.id}`}
                            onClick={(e) => handleTocJump(e, h.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#050167] py-1"
                          >
                            <ChevronRight className="w-3.5 h-3.5 text-[#050167] shrink-0" />
                            <span>{h.text}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Rendered Editorial Body */}
                <BlogContentRenderer content={post.content} />

                {/* Tags */}
                {Array.isArray(post.tags) && post.tags.length > 0 && (
                  <div className="mt-10 pt-6 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 mr-1">
                      <Tag className="w-3.5 h-3.5" />
                      Topics:
                    </span>
                    {post.tags.map((tag) => (
                      <Link
                        key={tag}
                        to={`/blog?q=${encodeURIComponent(tag)}`}
                        className="px-3 py-1 rounded-full bg-slate-100 hover:bg-[#050167] hover:text-[#40ffa7] text-slate-700 text-xs font-semibold transition-colors"
                      >
                        #{tag}
                      </Link>
                    ))}
                  </div>
                )}

                {/* Share & Updated Bar */}
                <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="text-xs text-slate-500">
                    {updatedDate && updatedDate !== publishedDate
                      ? `Last updated on ${updatedDate}`
                      : `Published on ${publishedDate}`}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-600 flex items-center gap-1 mr-1">
                      <Share2 className="w-3.5 h-3.5" />
                      Share:
                    </span>
                    <a
                      href={`https://wa.me/?text=${shareText}%20${shareUrlEncoded}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                    <a
                      href={`https://www.linkedin.com/sharing/share-offsite/?url=${shareUrlEncoded}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>LinkedIn</span>
                    </a>
                    <a
                      href={`https://twitter.com/intent/tweet?text=${shareText}&url=${shareUrlEncoded}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                    >
                      <span>X</span>
                    </a>
                    <a
                      href={`https://www.facebook.com/sharer/sharer.php?u=${shareUrlEncoded}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-colors"
                    >
                      <span>Facebook</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Link Copied!' : 'Copy Link'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* In-Article Conversion CTA */}
              <div className="mt-8 bg-gradient-to-r from-[#050167] to-[#001f3f] rounded-3xl p-7 sm:p-10 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-start gap-4 max-w-xl">
                  <img
                    src="/advisor.jpg"
                    alt="Mr. Gideon Babs — Academic Advisor"
                    className="w-16 h-16 rounded-2xl object-cover object-top border-2 border-[#40ffa7] shadow-lg shrink-0 hidden sm:block"
                  />
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#40ffa7]/20 text-[#40ffa7] text-[11px] font-bold uppercase tracking-wider mb-2">
                      <Award className="w-3.5 h-3.5" />
                      Tailored UK Tutoring
                    </span>
                    <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                      Want a Personalised Revision Plan for Your Child?
                    </h2>
                    <p className="mt-1.5 text-slate-200 text-xs sm:text-sm leading-relaxed">
                      Book a free 20-minute diagnostic consultation with our UK curriculum specialists to pinpoint syllabus gaps and build a structured plan.
                    </p>
                  </div>
                </div>
                <Link
                  to="/book-consultation"
                  className="shrink-0 px-6 py-3.5 rounded-2xl bg-[#40ffa7] hover:bg-[#2be08d] text-[#001f3f] font-black text-sm transition-all shadow-lg hover:scale-105 active:scale-95 whitespace-nowrap"
                >
                  Book Free Consultation →
                </Link>
              </div>
            </div>
          </div>
        </article>
      )}

      {/* Related Guides & Flyers */}
      {relatedPosts.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-16">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl sm:text-2xl font-black text-[#001f3f] tracking-tight">
              More Academic Guides &amp; Notices
            </h2>
            <Link
              to="/blog"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[#050167] hover:underline"
            >
              <span>View all</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedPosts.map((rel) => {
              const relFlyer = rel.type === 'flyer';
              return (
                <Link
                  key={rel.id}
                  to={`/blog/${rel.slug}`}
                  className="bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between group hover:-translate-y-1"
                >
                  <div>
                    <div className="relative h-44 bg-slate-900 overflow-hidden">
                      <img
                        src={resolveBlogImageUrl(rel.flyer_image_url)}
                        alt={rel.cover_alt || rel.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <span
                        className={`absolute top-3 left-3 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full ${
                          relFlyer
                            ? 'bg-purple-600 text-white'
                            : 'bg-[#050167]/90 text-[#40ffa7]'
                        }`}
                      >
                        {relFlyer ? 'Event Flyer' : rel.category}
                      </span>
                    </div>
                    <div className="p-5">
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-2">
                        <span>
                          {new Date(rel.created_at).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </span>
                        <span>•</span>
                        <span>{rel.read_time || (relFlyer ? 'Event Notice' : '5 min read')}</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 group-hover:text-[#050167] transition-colors leading-snug line-clamp-2">
                        {rel.title}
                      </h3>
                      {rel.excerpt && (
                        <p className="mt-2 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {rel.excerpt}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="px-5 pb-5 pt-2 flex items-center justify-between text-xs font-bold text-[#050167]">
                    <span>{relFlyer ? 'View Event Flyer' : 'Read Full Guide'}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
