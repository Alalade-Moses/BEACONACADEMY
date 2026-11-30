import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../api/axios';
import { useSocket } from '../../context/SocketContext';
import { SEO } from '../../components/common/SEO';
import { BASE_URL } from '../../seo/seoConfig';
import { resolveBlogImageUrl, estimateReadTime } from '../../utils/blogMarkdown';
import {
  BookOpen,
  Clock,
  Calendar,
  ArrowRight,
  Search,
  Sparkles,
  Award,
  Megaphone,
  FileText,
  Radio,
  Star
} from 'lucide-react';

const CATEGORIES = [
  'All Topics',
  'GCSE Mastery',
  'A-Level & University',
  'Exam Techniques',
  'Parent Guides',
  'Announcements & Events'
];

const PAGE_SIZE = 9;

export const BlogPage = () => {
  const socket = useSocket();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'article' | 'flyer'
  const [selectedCategory, setSelectedCategory] = useState('All Topics');
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [realtimeNotice, setRealtimeNotice] = useState(null);

  const fetchLiveBlog = async () => {
    try {
      const res = await api.get('/blog');
      if (res.data?.success && Array.isArray(res.data?.posts)) {
        setPosts(res.data.posts);
      } else {
        setPosts([]);
      }
    } catch (err) {
      console.warn('Backend blog fetch returned no posts or error:', err.message);
      setPosts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLiveBlog();
  }, []);

  // Backwards-compatibility: redirect legacy /blog#<slug> links to the dedicated /blog/<slug> page
  useEffect(() => {
    if (window.location.hash && window.location.hash.length > 1) {
      const legacySlug = window.location.hash.replace(/^#/, '').trim();
      if (legacySlug && !legacySlug.includes('/')) {
        navigate(`/blog/${encodeURIComponent(legacySlug)}`, { replace: true });
      }
    }
  }, [navigate]);

  // Socket.IO Real-Time Listener
  useEffect(() => {
    if (!socket) return;

    const handleRealtimeChange = (data) => {
      fetchLiveBlog();
      const actionText =
        data?.action === 'create'
          ? 'A new guide was just published live!'
          : 'The blog was just updated!';
      setRealtimeNotice(actionText);
      setTimeout(() => setRealtimeNotice(null), 4000);
    };

    socket.on('blog:changed', handleRealtimeChange);
    socket.on('blog:created', handleRealtimeChange);
    socket.on('blog:updated', handleRealtimeChange);
    socket.on('blog:deleted', handleRealtimeChange);

    return () => {
      socket.off('blog:changed', handleRealtimeChange);
      socket.off('blog:created', handleRealtimeChange);
      socket.off('blog:updated', handleRealtimeChange);
      socket.off('blog:deleted', handleRealtimeChange);
    };
  }, [socket]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [typeFilter, selectedCategory, searchQuery]);

  // Filtered Items
  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      const matchesType = typeFilter === 'all' || post.type === typeFilter;
      const matchesCategory =
        selectedCategory === 'All Topics' ||
        post.category?.toLowerCase() === selectedCategory.toLowerCase();
      const matchesSearch =
        !q ||
        post.title?.toLowerCase().includes(q) ||
        post.excerpt?.toLowerCase().includes(q) ||
        post.seo_keywords?.toLowerCase().includes(q) ||
        post.author_name?.toLowerCase().includes(q) ||
        post.category?.toLowerCase().includes(q) ||
        (Array.isArray(post.tags) && post.tags.some((t) => String(t).toLowerCase().includes(q)));
      return matchesType && matchesCategory && matchesSearch;
    });
  }, [posts, typeFilter, selectedCategory, searchQuery]);

  // Pin top featured post into a magazine-style banner when viewing the default unfiltered feed
  const showFeaturedBanner =
    typeFilter === 'all' && selectedCategory === 'All Topics' && !searchQuery.trim();
  const featuredPost = useMemo(() => {
    if (!showFeaturedBanner) return null;
    return filteredPosts.find((p) => p.featured) || null;
  }, [filteredPosts, showFeaturedBanner]);

  const gridPosts = useMemo(() => {
    if (!featuredPost) return filteredPosts;
    return filteredPosts.filter((p) => p.id !== featuredPost.id);
  }, [filteredPosts, featuredPost]);

  const displayedGridPosts = gridPosts.slice(0, visibleCount);
  const articleCount = posts.filter((p) => p.type === 'article').length;
  const flyerCount = posts.filter((p) => p.type === 'flyer').length;

  // Schema.org Blog + individual dedicated BlogPosting URLs
  const blogSchema = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'Blog',
      '@id': `${BASE_URL}/blog#blog`,
      url: `${BASE_URL}/blog`,
      name: 'Beacon Bridge Academics Educational Insights & Event Flyers',
      description:
        'Expert academic insights, GCSE & A-Level revision blueprints, and event flyers from UK curriculum specialists.',
      publisher: {
        '@type': 'EducationalOrganization',
        '@id': `${BASE_URL}/#organization`,
        name: 'Beacon Bridge Academics',
        url: BASE_URL
      },
      blogPost: posts.map((art) => ({
        '@type': 'BlogPosting',
        headline: art.title,
        description: art.seo_description || art.excerpt || '',
        image: resolveBlogImageUrl(art.flyer_image_url, { absolute: true }),
        author: {
          '@type': 'Person',
          name: art.author_name || 'Beacon Bridge Academics'
        },
        datePublished: art.created_at,
        dateModified: art.updated_at || art.created_at,
        url: `${BASE_URL}/blog/${art.slug}`
      }))
    }),
    [posts]
  );

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <SEO
        title="UK Tutoring & Exam Insights Blog | GCSE, A-Level Guides & Flyers"
        description="Expert revision blueprints, A-Level study techniques, event flyers, and parent tuition advice written by verified UK curriculum teachers at Beacon Bridge Academics."
        canonicalPath="/blog"
        schemaJson={blogSchema}
      />

      {/* Floating Real-Time Update Toast */}
      {realtimeNotice && (
        <div className="fixed top-24 right-4 z-50 animate-in slide-in-from-top-4 duration-300">
          <div className="bg-[#050167] text-[#40ffa7] px-4 py-2.5 rounded-2xl shadow-2xl border border-[#40ffa7]/30 flex items-center gap-2 text-xs font-bold">
            <Radio className="w-4 h-4 animate-pulse text-[#40ffa7]" />
            <span>{realtimeNotice}</span>
          </div>
        </div>
      )}

      {/* Hero Header */}
      <section className="bg-[#001f3f] text-white py-20 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        <img
          src="/pages/blog-hero.jpg"
          alt="Beacon Bridge Academics study journal, library books and revision notes"
          className="absolute inset-0 w-full h-full object-cover object-center z-0"
          loading="eager"
          decoding="async"
          fetchPriority="high"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#001f3f]/80 via-[#050167]/65 to-[#001f3f]/75 z-0" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#001f3f]/75 via-transparent to-[#001f3f]/30 z-0" />
        <div className="max-w-6xl mx-auto relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-[#40ffa7]/30 text-[#40ffa7] text-xs font-bold uppercase tracking-wider mb-5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Beacon Bridge Academic Journal &amp; Live Notices</span>
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#40ffa7] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#40ffa7]"></span>
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight max-w-3xl mx-auto leading-tight">
            Academic Insights, Revision Blueprints &amp; Event Flyers
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-200 max-w-2xl mx-auto font-normal">
            Practical UK GCSE &amp; A-Level revision guides, parent advice, and upcoming academic events curated by our specialist educators.
          </p>

          {/* Search Bar */}
          <div className="mt-8 max-w-xl mx-auto relative">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search guides, topics, or event flyers (e.g. GCSE revision, A-Level, exam boards)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white/95 text-slate-900 placeholder-slate-500 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] shadow-xl"
            />
          </div>
        </div>
      </section>

      {/* Main Filter Toolbar */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div className="flex items-center gap-2 p-1 bg-white border border-slate-200 rounded-2xl shadow-sm">
            <button
              onClick={() => setTypeFilter('all')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                typeFilter === 'all'
                  ? 'bg-[#050167] text-[#40ffa7] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>All Publications</span>
              <span className="text-[10px] opacity-75">({posts.length})</span>
            </button>

            <button
              onClick={() => setTypeFilter('article')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                typeFilter === 'article'
                  ? 'bg-[#050167] text-[#40ffa7] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Articles ({articleCount})</span>
            </button>

            <button
              onClick={() => setTypeFilter('flyer')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                typeFilter === 'flyer'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-purple-700'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>Event Flyers ({flyerCount})</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Real-Time Sync Active</span>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all shadow-sm ${
                selectedCategory === cat
                  ? 'bg-[#050167] text-[#40ffa7] shadow-md scale-105'
                  : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Publications Section */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {loading ? (
          <div className="text-center py-24 bg-white rounded-3xl border border-slate-200">
            <div className="w-8 h-8 border-3 border-[#050167] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs font-bold text-slate-500">Loading publications...</p>
          </div>
        ) : posts.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm max-w-2xl mx-auto overflow-hidden">
            <div className="relative h-56 sm:h-64 overflow-hidden">
              <img
                src="/pages/blog-hero.jpg"
                alt="Beacon Bridge Academic Journal and Study Library"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#001f3f]/80 via-[#001f3f]/25 to-transparent" />
              <div className="absolute bottom-4 left-6 right-6 flex items-center justify-between text-white">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#40ffa7] text-[#001f3f] text-[11px] font-black uppercase tracking-wider">
                  <BookOpen className="w-3.5 h-3.5" />
                  Academic Journal
                </span>
                <span className="text-xs font-semibold text-white/90">
                  GCSE · A-Level · IELTS · Parent Guides
                </span>
              </div>
            </div>
            <div className="text-center p-8 sm:p-10">
              <h2 className="text-xl font-bold text-[#001f3f]">No Publications Yet</h2>
              <p className="text-slate-600 text-sm mt-2 leading-relaxed">
                Our academic faculty will be publishing curriculum revision blueprints, GCSE &amp; A-Level exam techniques, and upcoming seminar flyers here soon.
              </p>
            </div>
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 p-8 max-w-lg mx-auto">
            <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h2 className="text-lg font-bold text-slate-800">No matching publications found</h2>
            <p className="text-slate-500 text-sm mt-1">
              Try refining your search query or choosing another topic category.
            </p>
            <button
              onClick={() => {
                setSelectedCategory('All Topics');
                setTypeFilter('all');
                setSearchQuery('');
              }}
              className="mt-4 px-4 py-2 bg-[#050167] text-white rounded-xl text-xs font-bold hover:bg-[#001f3f] transition-all"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {/* Featured Publication Hero Card */}
            {featuredPost && (
              <Link
                to={`/blog/${featuredPost.slug}`}
                className="group block bg-white rounded-3xl overflow-hidden border border-slate-200/90 shadow-md hover:shadow-2xl transition-all duration-300"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-[360px] bg-slate-900 overflow-hidden">
                    <img
                      src={resolveBlogImageUrl(featuredPost.flyer_image_url)}
                      alt={featuredPost.cover_alt || featuredPost.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-4 left-4 flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#40ffa7] text-[#001f3f] text-[11px] font-black uppercase tracking-wider shadow-md">
                        <Star className="w-3 h-3 fill-current" />
                        Featured
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider shadow-md ${
                          featuredPost.type === 'flyer'
                            ? 'bg-purple-600 text-white'
                            : 'bg-[#050167]/90 text-[#40ffa7]'
                        }`}
                      >
                        {featuredPost.type === 'flyer' ? 'Event Flyer' : featuredPost.category}
                      </span>
                    </div>
                  </div>

                  <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-3 text-xs text-slate-500 mb-3 font-medium">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#050167]" />
                          {new Date(featuredPost.created_at).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric'
                          })}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#050167]" />
                          {featuredPost.read_time || estimateReadTime(featuredPost.content, featuredPost.type)}
                        </span>
                      </div>

                      <h2 className="text-2xl sm:text-3xl font-black text-[#001f3f] group-hover:text-[#050167] transition-colors leading-tight">
                        {featuredPost.title}
                      </h2>

                      <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed line-clamp-3">
                        {featuredPost.excerpt ||
                          featuredPost.seo_description ||
                          (featuredPost.content ? `${featuredPost.content.substring(0, 180)}...` : '')}
                      </p>

                      {Array.isArray(featuredPost.tags) && featuredPost.tags.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {featuredPost.tags.slice(0, 4).map((tag) => (
                            <span
                              key={tag}
                              className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{featuredPost.author_name}</p>
                        <p className="text-[11px] text-slate-500">{featuredPost.author_role}</p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#050167] text-[#40ffa7] font-bold text-xs shadow-sm group-hover:bg-[#001f3f] transition-colors">
                        <span>{featuredPost.type === 'flyer' ? 'View Event Flyer' : 'Read Full Guide'}</span>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            )}

            {/* Main Articles & Flyers Grid */}
            {displayedGridPosts.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {displayedGridPosts.map((item) => {
                  const isFlyer = item.type === 'flyer';
                  const postUrl = `/blog/${item.slug}`;

                  return (
                    <article
                      key={item.id}
                      className={`bg-white rounded-3xl overflow-hidden border shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between group hover:-translate-y-1 ${
                        isFlyer ? 'border-purple-200 ring-2 ring-purple-500/10' : 'border-slate-200/80'
                      }`}
                    >
                      <div>
                        <Link
                          to={postUrl}
                          className="block relative h-52 overflow-hidden bg-slate-900"
                        >
                          <img
                            src={resolveBlogImageUrl(item.flyer_image_url)}
                            alt={item.cover_alt || item.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-95 group-hover:opacity-100"
                            loading="lazy"
                          />

                          <span
                            className={`absolute top-3 left-3 text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full shadow-md ${
                              isFlyer
                                ? 'bg-purple-600 text-white border border-purple-400/50'
                                : 'bg-[#050167]/90 backdrop-blur-md text-[#40ffa7] border border-[#40ffa7]/30'
                            }`}
                          >
                            {isFlyer ? 'Event Flyer' : item.category}
                          </span>
                        </Link>

                        <div className="p-6">
                          <div className="flex items-center gap-3 text-xs text-slate-500 mb-3 font-medium">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              {new Date(item.created_at).toLocaleDateString('en-GB', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric'
                              })}
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              {item.read_time || estimateReadTime(item.content, item.type)}
                            </span>
                          </div>

                          <h2 className="text-lg font-bold text-slate-900 group-hover:text-[#050167] transition-colors leading-snug line-clamp-2">
                            <Link to={postUrl}>{item.title}</Link>
                          </h2>

                          <p className="mt-2.5 text-xs sm:text-sm text-slate-600 line-clamp-3 leading-relaxed">
                            {item.excerpt ||
                              item.seo_description ||
                              (item.content ? `${item.content.substring(0, 120)}...` : '')}
                          </p>
                        </div>
                      </div>

                      <div className="p-6 pt-0">
                        <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                          <div>
                            <p className="text-xs font-bold text-slate-900">{item.author_name}</p>
                            <p className="text-[10px] text-slate-500">{item.author_role}</p>
                          </div>

                          <Link
                            to={postUrl}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs transition-colors group/btn ${
                              isFlyer
                                ? 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                                : 'bg-slate-50 hover:bg-[#40ffa7]/20 text-[#050167]'
                            }`}
                          >
                            <span>{isFlyer ? 'View Flyer' : 'Read Guide'}</span>
                            <ArrowRight className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Load More Pagination */}
            {gridPosts.length > visibleCount && (
              <div className="text-center pt-4">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-white hover:bg-[#050167] text-[#050167] hover:text-[#40ffa7] border border-slate-200 font-bold text-sm shadow-sm transition-all"
                >
                  <span>Load More Publications ({gridPosts.length - visibleCount} remaining)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Free Academic Consultation Banner */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-20">
        <div className="bg-gradient-to-r from-[#050167] to-[#001f3f] rounded-3xl p-8 sm:p-12 text-white relative overflow-hidden shadow-2xl flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex items-start gap-5 max-w-xl">
            <img
              src="/advisor.jpg"
              alt="Mr. Gideon Babs"
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover object-top border-2 border-[#40ffa7] shadow-xl shrink-0 hidden sm:block"
            />
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#40ffa7]/20 text-[#40ffa7] text-xs font-bold uppercase tracking-wider mb-3">
                <Award className="w-3.5 h-3.5" />
                Tailored UK Mentoring
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Unlock Your Child&apos;s True Academic Potential
              </h2>
              <p className="mt-2 text-slate-200 text-sm leading-relaxed">
                Book a complimentary 20-minute diagnostic consultation with Mr. Gideon Babs or our senior academic advisors to identify syllabus gaps and build an individualized tuition plan.
              </p>
            </div>
          </div>
          <Link
            to="/book-consultation"
            className="shrink-0 px-6 py-3.5 rounded-2xl bg-[#40ffa7] hover:bg-[#2be08d] text-[#001f3f] font-black text-sm transition-all shadow-lg shadow-[#40ffa7]/25 hover:scale-105 active:scale-95"
          >
            Book a Free Consultation →
          </Link>
        </div>
      </section>
    </div>
  );
};
