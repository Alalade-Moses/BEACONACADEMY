import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useSocket } from '../../context/SocketContext';
import { showSuccess, showError, showConfirm } from '../../utils/swal';
import {
  BlogContentRenderer,
  slugifyBlogSlug,
  extractHeadings,
  extractFaqItems,
  estimateReadTime,
  resolveBlogImageUrl,
  SITE_ORIGIN
} from '../../utils/blogMarkdown';
import {
  Newspaper,
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  UploadCloud,
  Image as ImageIcon,
  FileText,
  X,
  ExternalLink,
  Megaphone,
  Globe,
  Bold,
  Italic,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Link2,
  Quote,
  HelpCircle,
  Copy,
  Check,
  Star,
  Sparkles,
  RefreshCw
} from 'lucide-react';

const CATEGORIES = [
  'GCSE Mastery',
  'A-Level & University',
  'Exam Techniques',
  'Parent Guides',
  'Announcements & Events'
];

const EMPTY_FORM = {
  title: '',
  slug: '',
  category: 'GCSE Mastery',
  type: 'article',
  excerpt: '',
  content: '',
  flyer_image_url: '',
  cover_alt: '',
  seo_title: '',
  seo_description: '',
  seo_keywords: '',
  tags: '',
  show_toc: true,
  author_name: 'Beacon Bridge Academic Team',
  author_role: 'UK Curriculum & Exam Specialists',
  read_time: '',
  status: 'published',
  featured: false
};

export const AdminBlog = () => {
  const socket = useSocket();
  const contentRef = useRef(null);

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('all'); // 'all' | 'article' | 'flyer'
  const [filterCategory, setFilterCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [editorTab, setEditorTab] = useState('write'); // 'write' | 'preview'
  const [slugLocked, setSlugLocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  // Inline Body Image Inserter State (for adding photos/charts between headlines)
  const [inlineImgOpen, setInlineImgOpen] = useState(false);
  const [inlineImgUrl, setInlineImgUrl] = useState('');
  const [inlineImgAlt, setInlineImgAlt] = useState('');
  const [uploadingInlineImg, setUploadingInlineImg] = useState(false);
  const inlineCursorRef = useRef(null);

  const fetchPosts = async () => {
    try {
      setLoading(true);
      const res = await api.get('/blog', { params: { status: 'all' } });
      if (res.data.success && res.data.posts) {
        setPosts(res.data.posts);
      }
    } catch (err) {
      console.error('Failed to load blog posts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  // Listen for real-time socket events
  useEffect(() => {
    if (!socket) return;
    const handleBlogEvent = () => fetchPosts();

    socket.on('blog:changed', handleBlogEvent);
    socket.on('blog:created', handleBlogEvent);
    socket.on('blog:updated', handleBlogEvent);
    socket.on('blog:deleted', handleBlogEvent);

    return () => {
      socket.off('blog:changed', handleBlogEvent);
      socket.off('blog:created', handleBlogEvent);
      socket.off('blog:updated', handleBlogEvent);
      socket.off('blog:deleted', handleBlogEvent);
    };
  }, [socket]);

  const handleOpenCreateModal = (type = 'article') => {
    setEditingPost(null);
    setEditorTab('write');
    setSlugLocked(false);
    setInlineImgOpen(false);
    setInlineImgUrl('');
    setInlineImgAlt('');
    setForm({
      ...EMPTY_FORM,
      category: type === 'flyer' ? 'Announcements & Events' : 'GCSE Mastery',
      type,
      read_time: type === 'flyer' ? 'Event Notice' : '',
      show_toc: type !== 'flyer'
    });
    setModalOpen(true);
  };

  const handleOpenEditModal = (post) => {
    setEditingPost(post);
    setEditorTab('write');
    setSlugLocked(true); // Preserve existing published URLs unless intentionally changed
    setInlineImgOpen(false);
    setInlineImgUrl('');
    setInlineImgAlt('');
    setForm({
      title: post.title || '',
      slug: post.slug || '',
      category: post.category || 'GCSE Mastery',
      type: post.type || 'article',
      excerpt: post.excerpt || '',
      content: post.content || '',
      flyer_image_url: post.flyer_image_url || '',
      cover_alt: post.cover_alt || '',
      seo_title: post.seo_title || '',
      seo_description: post.seo_description || '',
      seo_keywords: post.seo_keywords || '',
      tags: Array.isArray(post.tags) ? post.tags.join(', ') : (post.tags || ''),
      show_toc: post.show_toc !== false,
      author_name: post.author_name || 'Beacon Bridge Academic Team',
      author_role: post.author_role || 'UK Curriculum & Exam Specialists',
      read_time: post.read_time || '',
      status: post.status || 'published',
      featured: Boolean(post.featured)
    });
    setModalOpen(true);
  };

  const handleTitleChange = (newTitle) => {
    setForm((prev) => ({
      ...prev,
      title: newTitle,
      slug: slugLocked ? prev.slug : slugifyBlogSlug(newTitle)
    }));
  };

  const handleSlugChange = (val) => {
    setSlugLocked(true);
    // Allow typing freely while keeping clean URL characters (strip spaces/leading slashes cleanly)
    const cleaned = val
      .replace(/^\/+/, '')
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');
    setForm((prev) => ({ ...prev, slug: cleaned }));
  };

  // Editorial Formatting Toolbar Helper
  const insertMarkdown = (before, after = '', placeholder = '') => {
    const el = contentRef.current;
    if (!el) {
      setForm((prev) => ({ ...prev, content: `${prev.content}${before}${placeholder}${after}` }));
      return;
    }

    const start = el.selectionStart ?? form.content.length;
    const end = el.selectionEnd ?? form.content.length;
    const selected = form.content.slice(start, end);
    const insertText = `${before}${selected || placeholder}${after}`;
    const updated = form.content.slice(0, start) + insertText + form.content.slice(end);

    setForm((prev) => ({ ...prev, content: updated }));

    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + before.length + (selected || placeholder).length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const handleInsertLink = () => {
    const el = contentRef.current;
    const selected = el
      ? form.content.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0)
      : '';
    const linkText = selected || 'exam board guide';
    insertMarkdown('[', '](/curriculum)', linkText);
  };

  const handleInsertFaqTemplate = () => {
    const snippet = `\n\n## Frequently Asked Questions\n\n### Your first common question here?\n\nWrite a clear, helpful answer here.\n\n### Your second common question here?\n\nWrite another concise answer here.\n`;
    setForm((prev) => ({ ...prev, content: `${prev.content.trimEnd()}${snippet}` }));
  };

  // Inline Body Image Drawer (insert images/charts between any headlines or paragraphs)
  const handleToggleInlineImage = () => {
    const el = contentRef.current;
    if (el) {
      inlineCursorRef.current = el.selectionStart ?? form.content.length;
    } else {
      inlineCursorRef.current = form.content.length;
    }
    setInlineImgOpen((prev) => !prev);
  };

  const handleInlineImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showError('Invalid File', 'Please upload a valid image file (PNG, JPG, WEBP, GIF).');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    setUploadingInlineImg(true);
    try {
      const res = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data.url) {
        setInlineImgUrl(res.data.url);
        if (!inlineImgAlt.trim()) {
          const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
          setInlineImgAlt(cleanName);
        }
      }
    } catch (err) {
      console.error('Inline image upload failed:', err);
      showError('Upload Failed', err.response?.data?.message || 'Could not upload inline image.');
    } finally {
      setUploadingInlineImg(false);
    }
  };

  const handleConfirmInsertInlineImage = () => {
    const url = inlineImgUrl.trim();
    if (!url) {
      showError('Image Required', 'Please upload an image file or paste an image URL first.');
      return;
    }
    const cleanAlt = inlineImgAlt.trim().replace(/[\[\]]/g, '') || 'Article illustration';
    const markdownSnippet = `\n\n![${cleanAlt}](${url})\n\n`;

    const pos =
      typeof inlineCursorRef.current === 'number'
        ? Math.min(inlineCursorRef.current, form.content.length)
        : form.content.length;

    const updated =
      form.content.slice(0, pos).trimEnd() +
      markdownSnippet +
      form.content.slice(pos).trimStart();

    setForm((prev) => ({ ...prev, content: updated }));
    setInlineImgUrl('');
    setInlineImgAlt('');
    setInlineImgOpen(false);

    requestAnimationFrame(() => {
      const el = contentRef.current;
      if (el) {
        el.focus();
        const nextPos = Math.min(pos + markdownSnippet.length, updated.length);
        el.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  // Image / Flyer File Upload Handler
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showError('Invalid File', 'Please upload a valid image file (PNG, JPG, WEBP, GIF).');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    setUploadingImage(true);
    try {
      const res = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data.url) {
        setForm((prev) => ({ ...prev, flyer_image_url: res.data.url }));
        showSuccess('Image Uploaded', 'Cover / flyer image uploaded successfully.');
      }
    } catch (err) {
      console.error('Image upload failed:', err);
      showError('Upload Failed', err.response?.data?.message || 'Could not upload image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      showError('Required Field', 'Please provide a main headline for the blog post or flyer.');
      return;
    }

    const payload = {
      ...form,
      slug: slugifyBlogSlug(form.slug || form.title),
      read_time: form.read_time.trim() || estimateReadTime(form.content, form.type)
    };

    setSaving(true);
    try {
      if (editingPost) {
        const res = await api.put(`/blog/${editingPost.id}`, payload);
        const savedSlug = res.data?.post?.slug || payload.slug;
        showSuccess(
          'Post Updated',
          form.status === 'draft'
            ? `Saved as Draft. Preview it at /blog/${savedSlug}`
            : `Live at ${SITE_ORIGIN}/blog/${savedSlug}`
        );
      } else {
        const res = await api.post('/blog', payload);
        const savedSlug = res.data?.post?.slug || payload.slug;
        showSuccess(
          form.status === 'draft' ? 'Saved as Draft!' : 'Published!',
          form.status === 'draft'
            ? `Draft ready to preview at /blog/${savedSlug}`
            : `Now live at ${SITE_ORIGIN}/blog/${savedSlug}`
        );
      }
      setModalOpen(false);
      fetchPosts();
    } catch (err) {
      console.error('Save failed:', err);
      showError('Failed to Save', err.response?.data?.message || 'Could not save post.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (post) => {
    const confirmed = await showConfirm(
      'Delete Post?',
      `Are you sure you want to permanently delete "${post.title}"? This cannot be undone.`
    );
    if (!confirmed) return;

    try {
      await api.delete(`/blog/${post.id}`);
      showSuccess('Deleted', 'The post has been removed from the platform.');
      fetchPosts();
    } catch (err) {
      showError('Delete Failed', err.response?.data?.message || 'Could not delete post.');
    }
  };

  const handleCopyUrl = async (post) => {
    const url = `${SITE_ORIGIN}/blog/${post.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(post.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showError('Copy Failed', `Copy manually: ${url}`);
    }
  };

  // Live preview computed values
  const previewHeadings = useMemo(() => extractHeadings(form.content), [form.content]);
  const previewFaqs = useMemo(() => extractFaqItems(form.content), [form.content]);
  const computedSlug = slugifyBlogSlug(form.slug || form.title) || 'your-keyword-url-slug';
  const seoTitlePreview = form.seo_title.trim() || form.title.trim() || 'Your Blog Headline Here';
  const seoDescPreview =
    form.seo_description.trim() ||
    form.excerpt.trim() ||
    'Write a compelling 120–155 character meta description that summarises the guide for Google searchers...';
  const seoTitleLen = (form.seo_title.trim() || form.title.trim()).length;
  const seoDescLen = (form.seo_description.trim() || form.excerpt.trim()).length;
  const estimatedTime = estimateReadTime(form.content, form.type);

  // Filter & Search
  const filteredPosts = posts.filter((post) => {
    const matchesType = filterType === 'all' || post.type === filterType;
    const matchesCategory = filterCategory === 'all' || post.category === filterCategory;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      post.title?.toLowerCase().includes(q) ||
      post.slug?.toLowerCase().includes(q) ||
      post.excerpt?.toLowerCase().includes(q) ||
      post.author_name?.toLowerCase().includes(q);
    return matchesType && matchesCategory && matchesSearch;
  });

  const totalArticles = posts.filter((p) => p.type === 'article').length;
  const totalFlyers = posts.filter((p) => p.type === 'flyer').length;
  const totalPublished = posts.filter((p) => p.status === 'published').length;
  const totalDrafts = posts.filter((p) => p.status !== 'published').length;

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Top Banner / Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-[#050167]/10 text-[#050167]">
              <Newspaper className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              SEO Blog &amp; Event Flyers CMS
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Each article and flyer gets its own Google-indexed URL (<code className="text-[#050167] font-semibold">/blog/your-slug</code>), custom SEO meta tags, social share preview card, and automatic sitemap entry.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/blog"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-colors shadow-sm"
          >
            <Eye className="w-4 h-4 text-slate-500" />
            <span>View Live Blog</span>
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </Link>

          <button
            onClick={() => handleOpenCreateModal('flyer')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition-all shadow-md shadow-purple-600/20 active:scale-95"
          >
            <Megaphone className="w-4 h-4" />
            <span>+ Post Event Flyer</span>
          </button>

          <button
            onClick={() => handleOpenCreateModal('article')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#050167] hover:bg-[#001f3f] text-[#40ffa7] font-black text-xs transition-all shadow-md shadow-[#050167]/20 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>+ New SEO Article</span>
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Live Published</p>
            <p className="text-2xl font-black text-emerald-600 mt-1">{totalPublished}</p>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
            <Globe className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Drafts</p>
            <p className="text-2xl font-black text-amber-600 mt-1">{totalDrafts}</p>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
            <Edit2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">SEO Articles</p>
            <p className="text-2xl font-black text-[#050167] mt-1">{totalArticles}</p>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-[#050167]/10 flex items-center justify-center text-[#050167]">
            <FileText className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Event Flyers</p>
            <p className="text-2xl font-black text-purple-600 mt-1">{totalFlyers}</p>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-purple-50 flex items-center justify-center text-purple-600">
            <Megaphone className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl overflow-x-auto scrollbar-none">
          <button
            onClick={() => setFilterType('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              filterType === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({posts.length})
          </button>
          <button
            onClick={() => setFilterType('article')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              filterType === 'article' ? 'bg-white text-[#050167] shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Articles ({totalArticles})
          </button>
          <button
            onClick={() => setFilterType('flyer')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              filterType === 'flyer' ? 'bg-white text-purple-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Flyers ({totalFlyers})
          </button>
        </div>

        <div className="flex items-center gap-3 flex-1 max-w-lg">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#050167]"
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search headline, slug, or author..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#050167]"
            />
          </div>
        </div>
      </div>

      {/* Publications Grid */}
      {loading ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-slate-200">
          <div className="w-8 h-8 border-3 border-[#050167] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-bold text-slate-500">Loading publications...</p>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 p-8">
          <Newspaper className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">No publications found</h3>
          <p className="text-xs text-slate-500 mt-1">
            Create your first SEO-optimised article or event flyer to generate a dedicated page under /blog.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button
              onClick={() => handleOpenCreateModal('article')}
              className="px-3.5 py-2 bg-[#050167] text-white rounded-xl text-xs font-bold"
            >
              + Create SEO Article
            </button>
            <button
              onClick={() => handleOpenCreateModal('flyer')}
              className="px-3.5 py-2 bg-purple-600 text-white rounded-xl text-xs font-bold"
            >
              + Post Flyer
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPosts.map((post) => (
            <div
              key={post.id}
              className="bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-sm hover:shadow-lg transition-all duration-200 flex flex-col justify-between group"
            >
              <div>
                {/* Cover Banner */}
                <div className="relative h-44 bg-slate-100 overflow-hidden">
                  {post.flyer_image_url ? (
                    <img
                      src={post.flyer_image_url}
                      alt={post.cover_alt || post.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-300">
                      <ImageIcon className="w-10 h-10 mb-1" />
                      <span className="text-[11px] font-medium">Uses default journal banner</span>
                    </div>
                  )}

                  {/* Badges */}
                  <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 max-w-[70%]">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shadow-sm ${
                        post.type === 'flyer'
                          ? 'bg-purple-600 text-white'
                          : 'bg-[#050167] text-[#40ffa7]'
                      }`}
                    >
                      {post.type === 'flyer' ? 'Event Flyer' : 'Article'}
                    </span>

                    {post.featured && (
                      <span className="inline-flex items-center gap-0.5 bg-amber-400 text-slate-900 px-2 py-0.5 rounded-full text-[10px] font-black shadow-sm">
                        <Star className="w-2.5 h-2.5 fill-current" />
                        Featured
                      </span>
                    )}
                  </div>

                  {/* Status Badge */}
                  <span
                    className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-sm ${
                      post.status === 'published'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {post.status === 'published' ? '● Live' : '○ Draft'}
                  </span>
                </div>

                {/* Content Details */}
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 mb-2">
                    <span>
                      {new Date(post.created_at).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric'
                      })}
                      {' • '}
                      {post.read_time || estimateReadTime(post.content, post.type)}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 truncate">
                      {post.category}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 group-hover:text-[#050167] transition-colors leading-snug line-clamp-2">
                    {post.title}
                  </h3>

                  <p className="mt-2 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {post.seo_description || post.excerpt || 'No summary added yet.'}
                  </p>

                  {/* Real Dedicated URL Pill */}
                  <div className="mt-3 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 text-[11px] font-mono text-[#050167] truncate">
                    /blog/{post.slug}
                  </div>
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="p-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Link
                    to={`/blog/${post.slug}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#050167] hover:underline"
                  >
                    <span>{post.status === 'published' ? 'Open Page' : 'Preview Draft'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => handleCopyUrl(post)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-bold transition-colors"
                    title="Copy full shareable link"
                  >
                    {copiedId === post.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span className="text-emerald-700">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleOpenEditModal(post)}
                    className="p-1.5 rounded-lg bg-white hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors"
                    title="Edit Post"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => handleDelete(post)}
                    className="p-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 transition-colors"
                    title="Delete Post"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ================================================================= */}
      {/* FULL EDITORIAL & SEO POST CREATE / EDIT MODAL                     */}
      {/* ================================================================= */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[94vh] overflow-y-auto shadow-2xl border border-slate-200 p-5 sm:p-8 relative">
            <button
              onClick={() => setModalOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
              aria-label="Close editor"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="flex items-center gap-2 mb-1 pr-10">
              <span
                className={`p-1.5 rounded-lg ${
                  form.type === 'flyer' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-[#050167]'
                }`}
              >
                {form.type === 'flyer' ? <Megaphone className="w-4 h-4" /> : <Newspaper className="w-4 h-4" />}
              </span>
              <h2 className="text-xl font-black text-slate-900">
                {editingPost
                  ? 'Edit Publication & SEO Settings'
                  : form.type === 'flyer'
                    ? 'Create Event Flyer Page'
                    : 'Write New SEO Blog Article'}
              </h2>
            </div>
            <p className="text-xs text-slate-500 mb-5">
              Publishes a standalone page at{' '}
              <span className="font-mono font-bold text-[#050167]">
                beaconbridgeacademics.co.uk/blog/{computedSlug}
              </span>{' '}
              with unique Google SEO metadata &amp; WhatsApp/Social preview card.
            </p>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Type Switcher */}
              <div className="p-1.5 bg-slate-100 rounded-2xl flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      type: 'article',
                      show_toc: true,
                      read_time: f.read_time === 'Event Notice' ? '' : f.read_time
                    }))
                  }
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                    form.type === 'article'
                      ? 'bg-white text-[#050167] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>SEO Educational Article</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      type: 'flyer',
                      read_time: 'Event Notice',
                      category: 'Announcements & Events',
                      show_toc: false
                    }))
                  }
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                    form.type === 'flyer'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>Event Flyer Page</span>
                </button>
              </div>

              {/* 1. Main Headline (<h1>) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {form.type === 'flyer' ? 'Event Flyer Main Headline (H1) *' : 'Main Article Headline (H1) *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    form.type === 'flyer'
                      ? 'e.g. Easter GCSE & A-Level 2027 Intensive Revision Bootcamp'
                      : 'e.g. 10 Simple Ways to Boost Grades in 30 Days'
                  }
                  value={form.title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#050167]"
                />
              </div>

              {/* Category, Publish Status & Read Time */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#050167]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Publish Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#050167]"
                  >
                    <option value="published">Published (Live &amp; Indexed by Google)</option>
                    <option value="draft">Draft (Private Preview Only)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Read Time <span className="font-normal text-slate-400">(auto: {estimatedTime})</span>
                  </label>
                  <input
                    type="text"
                    placeholder={estimatedTime}
                    value={form.read_time}
                    onChange={(e) => setForm({ ...form, read_time: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#050167]"
                  />
                </div>
              </div>

              {/* 2. Cover / Flyer Image Upload (Fixed: type="text" so /uploads/... passes validation!) */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  {form.type === 'flyer'
                    ? 'Event Flyer Image (Upload or Paste HTTPS URL) *'
                    : 'Hero Cover & Social Share Preview Image'}
                </label>

                {form.flyer_image_url && (
                  <div className="relative h-44 rounded-xl overflow-hidden bg-slate-200 border border-slate-300">
                    <img
                      src={form.flyer_image_url}
                      alt={form.cover_alt || 'Cover preview'}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, flyer_image_url: '' })}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-900/70 text-white hover:bg-rose-600 transition-colors"
                      title="Remove image"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors shrink-0">
                    <UploadCloud className="w-4 h-4 text-slate-500" />
                    <span>{uploadingImage ? 'Uploading Image...' : 'Upload Image File'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleFileUpload}
                      disabled={uploadingImage}
                      className="hidden"
                    />
                  </label>

                  <input
                    type="text"
                    placeholder="Or paste image URL (https://... or /pages/blog-hero.jpg)"
                    value={form.flyer_image_url}
                    onChange={(e) => setForm({ ...form, flyer_image_url: e.target.value })}
                    className="flex-1 px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#050167]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Cover Image Alt Text (for Google Images &amp; accessibility)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UK GCSE student creating a 30-day colour-coded revision timetable"
                    value={form.cover_alt}
                    onChange={(e) => setForm({ ...form, cover_alt: e.target.value })}
                    className="w-full px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#050167]"
                  />
                </div>
              </div>

              {/* Short Excerpt */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Card Summary / Excerpt
                </label>
                <textarea
                  rows={2}
                  placeholder="A concise 1–2 sentence introduction displayed on the /blog listing cards..."
                  value={form.excerpt}
                  onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#050167]"
                />
              </div>

              {/* 3. Structured Body Editor with Formatting Toolbar + Live Preview */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                <div className="bg-slate-50 border-b border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                  {/* Write / Live Preview Tabs */}
                  <div className="flex items-center gap-1 bg-slate-200/70 p-0.5 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setEditorTab('write')}
                      className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${
                        editorTab === 'write' ? 'bg-white text-[#050167] shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      Write Article
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorTab('preview')}
                      className={`px-3 py-1 rounded-md text-xs font-bold transition-all flex items-center gap-1 ${
                        editorTab === 'preview' ? 'bg-white text-[#050167] shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Live Preview</span>
                    </button>
                  </div>

                  {/* Formatting Buttons */}
                  {editorTab === 'write' && (
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => insertMarkdown('\n## ', '\n\n', 'Section Heading')}
                        title="Main Section Heading (H2 — added to 'In this guide' Table of Contents)"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-[#050167] hover:text-[#40ffa7] border border-slate-200 text-[11px] font-bold text-slate-700 transition-colors"
                      >
                        <Heading2 className="w-3.5 h-3.5" />
                        <span>H2</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => insertMarkdown('\n### ', '\n\n', 'Subheading or Question')}
                        title="Subheading (H3 — also used for FAQ questions)"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-[#050167] hover:text-[#40ffa7] border border-slate-200 text-[11px] font-bold text-slate-700 transition-colors"
                      >
                        <Heading3 className="w-3.5 h-3.5" />
                        <span>H3</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => insertMarkdown('**', '**', 'Bold text')}
                        title="Bold"
                        className="p-1.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 text-slate-700"
                      >
                        <Bold className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertMarkdown('*', '*', 'Italic text')}
                        title="Italic"
                        className="p-1.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 text-slate-700"
                      >
                        <Italic className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertMarkdown('\n- ', '', 'Bullet item')}
                        title="Bullet list"
                        className="p-1.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 text-slate-700"
                      >
                        <List className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertMarkdown('\n1. ', '', 'First step')}
                        title="Numbered list"
                        className="p-1.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 text-slate-700"
                      >
                        <ListOrdered className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleInsertLink}
                        title="Insert clickable link [text](/curriculum)"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 text-[11px] font-bold text-slate-700"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Link</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleInlineImage}
                        title="Upload or insert an image anywhere between headlines or paragraphs"
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                          inlineImgOpen
                            ? 'bg-[#050167] text-[#40ffa7] border-[#050167]'
                            : 'bg-blue-50 hover:bg-blue-100 border-blue-200 text-[#050167]'
                        }`}
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>+ Image</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => insertMarkdown('\n> ', '\n', 'Key tip or parent takeaway...')}
                        title="Callout quote box"
                        className="p-1.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 text-slate-700"
                      >
                        <Quote className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleInsertFaqTemplate}
                        title="Insert FAQ section (auto-generates Google FAQPage schema)"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[11px] font-bold text-emerald-800"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>+ FAQ Block</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Inline Image Upload & Insert Drawer (between headlines/sections) */}
                {editorTab === 'write' && inlineImgOpen && (
                  <div className="bg-[#f4f7fc] border-b border-[#050167]/15 p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-extrabold text-[#050167] flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Insert Image at Cursor (between headlines or paragraphs)</span>
                      </p>
                      <button
                        type="button"
                        onClick={() => setInlineImgOpen(false)}
                        className="p-1 rounded-md text-slate-500 hover:bg-slate-200"
                        title="Close image box"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors shrink-0">
                        <UploadCloud className="w-3.5 h-3.5 text-[#050167]" />
                        <span>{uploadingInlineImg ? 'Uploading...' : 'Upload Photo / Graphic'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={handleInlineImageUpload}
                          disabled={uploadingInlineImg}
                          className="hidden"
                        />
                      </label>

                      <input
                        type="text"
                        placeholder="Or paste image URL (https://... or /uploads/...)"
                        value={inlineImgUrl}
                        onChange={(e) => setInlineImgUrl(e.target.value)}
                        className="flex-1 px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#050167]"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                      <input
                        type="text"
                        placeholder="Caption & Alt text (e.g. Red-Amber-Green GCSE topic checklist example)"
                        value={inlineImgAlt}
                        onChange={(e) => setInlineImgAlt(e.target.value)}
                        className="flex-1 px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#050167]"
                      />
                      <button
                        type="button"
                        onClick={handleConfirmInsertInlineImage}
                        disabled={uploadingInlineImg || !inlineImgUrl.trim()}
                        className="px-4 py-2 rounded-xl bg-[#050167] hover:bg-[#001f3f] text-[#40ffa7] font-black text-xs transition-colors disabled:opacity-40 shrink-0"
                      >
                        Insert into Article
                      </button>
                    </div>

                    {inlineImgUrl.trim() && (
                      <div className="flex items-center gap-3 pt-1">
                        <img
                          src={inlineImgUrl.trim()}
                          alt={inlineImgAlt || 'Inline preview'}
                          className="h-16 w-24 object-cover rounded-lg border border-slate-300 bg-white"
                        />
                        <p className="text-[11px] text-slate-600 leading-snug">
                          Ready to insert! Click <strong>Insert into Article</strong> to place this image right where your cursor was, then switch to <strong>Live Preview</strong> to see how it looks.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {editorTab === 'write' ? (
                  <textarea
                    ref={contentRef}
                    rows={12}
                    required
                    placeholder={
                      form.type === 'flyer'
                        ? 'Detail event dates, syllabus topics covered, pricing, schedule, and how to register...'
                        : 'Write your intro paragraph here...\n\n## 1. First Main Section\n\n![Optional caption](/uploads/your-image.jpg)\n\n**What to do:** Explain the action step clearly.\n\n**Why it works:** Add insight and link to our [curriculum guide](/curriculum).\n\n## Frequently Asked Questions\n\n### Question one?\n\nClear answer here.'
                    }
                    value={form.content}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    className="w-full px-4 py-3 text-sm font-mono text-slate-900 focus:outline-none resize-y min-h-[260px]"
                  />
                ) : (
                  <div className="p-6 sm:p-8 max-h-[460px] overflow-y-auto bg-white">
                    <span className="inline-block px-3 py-1 rounded-full bg-[#050167] text-[#40ffa7] text-[10px] font-black uppercase tracking-wider mb-3">
                      {form.category}
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-black text-[#001f3f] leading-tight">
                      {form.title || 'Untitled Headline'}
                    </h1>
                    {form.flyer_image_url && (
                      <img
                        src={resolveBlogImageUrl(form.flyer_image_url)}
                        alt={form.cover_alt || form.title}
                        className="mt-4 w-full h-56 object-cover rounded-2xl border border-slate-200"
                      />
                    )}
                    {form.show_toc && previewHeadings.length >= 2 && (
                      <div className="my-5 rounded-2xl bg-[#f4f7fc] border border-[#050167]/15 p-4">
                        <p className="text-[11px] font-black uppercase tracking-wider text-[#050167] mb-2">
                          In this guide (auto-generated from {previewHeadings.length} H2 headings)
                        </p>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-slate-700 font-medium">
                          {previewHeadings.map((h) => (
                            <li key={h.id}>• {h.text}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <BlogContentRenderer content={form.content} />
                  </div>
                )}

                <div className="bg-slate-50 border-t border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>
                    Detected: <strong>{previewHeadings.length}</strong> H2 section(s)
                    {' • '}
                    <strong>{(form.content.match(/!\[[^\]]*\]\([^)\s]+\)/g) || []).length}</strong> inline image(s)
                    {previewFaqs.length > 0 && (
                      <>
                        {' • '}
                        <span className="text-emerald-700 font-bold">
                          {previewFaqs.length} FAQ item(s) → Auto Google FAQ Schema enabled
                        </span>
                      </>
                    )}
                  </span>
                  <span>Click <strong>+ Image</strong> to insert photos anywhere between headlines</span>
                </div>
              </div>

              {/* 4. SEO & Google Search Optimisation Panel */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[#f4f7fc] border border-[#050167]/15 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#050167]" />
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#050167]">
                      Google SEO &amp; Keyword URL Settings
                    </h3>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Auto-injected into HTML &amp; /sitemap.xml
                  </span>
                </div>

                {/* Keyword-Optimised URL Slug */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">
                      Optimised Page URL Slug *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setSlugLocked(false);
                        setForm((prev) => ({ ...prev, slug: slugifyBlogSlug(prev.title) }));
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#050167] hover:underline"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Generate from Headline</span>
                    </button>
                  </div>
                  <div className="flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-[#050167]">
                    <span className="px-3 py-2.5 bg-slate-100 text-slate-500 text-xs font-mono border-r border-slate-200 whitespace-nowrap">
                      /blog/
                    </span>
                    <input
                      type="text"
                      placeholder="10-simple-ways-to-boost-grades-in-30-days"
                      value={form.slug}
                      onChange={(e) => handleSlugChange(e.target.value)}
                      className="flex-1 px-3 py-2.5 text-xs font-mono text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                {/* SEO Title Tag & Meta Description */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-slate-700">
                        SEO Title Tag (Google Headline)
                      </label>
                      <span
                        className={`text-[11px] font-bold ${
                          seoTitleLen > 60
                            ? 'text-amber-600'
                            : seoTitleLen >= 30
                              ? 'text-emerald-600'
                              : 'text-slate-400'
                        }`}
                      >
                        {seoTitleLen}/60 chars
                      </span>
                    </div>
                    <input
                      type="text"
                      placeholder="Leave blank to use Main Headline (ideal: 35–60 chars)"
                      value={form.seo_title}
                      onChange={(e) => setForm({ ...form, seo_title: e.target.value })}
                      className="w-full px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#050167]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Focus Keywords (comma-separated)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. boost grades in 30 days, GCSE revision tips, A-Level revision"
                      value={form.seo_keywords}
                      onChange={(e) => setForm({ ...form, seo_keywords: e.target.value })}
                      className="w-full px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#050167]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">
                      SEO Meta Description (shown on Google &amp; WhatsApp preview)
                    </label>
                    <span
                      className={`text-[11px] font-bold ${
                        seoDescLen > 160
                          ? 'text-amber-600'
                          : seoDescLen >= 110
                            ? 'text-emerald-600'
                            : 'text-slate-400'
                      }`}
                    >
                      {seoDescLen}/160 chars
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="e.g. Ten practical ways to boost grades in 30 days. GCSE and A-Level revision tips, a 30-day plan and a tip for parents to start tonight."
                    value={form.seo_description}
                    onChange={(e) => setForm({ ...form, seo_description: e.target.value })}
                    className="w-full px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#050167]"
                  />
                </div>

                {/* Live Google Search Snippet Preview */}
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Live Google Search Result Preview
                  </p>
                  <p className="text-[11px] text-slate-600 truncate">
                    beaconbridgeacademics.co.uk › blog › {computedSlug}
                  </p>
                  <p className="text-base font-medium text-[#1a0dab] leading-snug mt-0.5 line-clamp-1">
                    {seoTitlePreview}
                  </p>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                    {seoDescPreview}
                  </p>
                </div>

                {/* Tags & Display Toggles */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Topic Tags (comma-separated)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. GCSE Revision, A-Level, Exam Technique, Parent Guide"
                      value={form.tags}
                      onChange={(e) => setForm({ ...form, tags: e.target.value })}
                      className="w-full px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#050167]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-2 md:pt-5">
                    {form.type !== 'flyer' && (
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.show_toc}
                          onChange={(e) => setForm({ ...form, show_toc: e.target.checked })}
                          className="w-4 h-4 rounded accent-[#050167]"
                        />
                        <span>Show &ldquo;In this guide&rdquo; Table of Contents</span>
                      </label>
                    )}

                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.featured}
                        onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                        className="w-4 h-4 rounded accent-[#050167]"
                      />
                      <span>Feature at top of /blog</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Author Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Author Name
                  </label>
                  <input
                    type="text"
                    value={form.author_name}
                    onChange={(e) => setForm({ ...form, author_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#050167]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Author Title / Role
                  </label>
                  <input
                    type="text"
                    value={form.author_role}
                    onChange={(e) => setForm({ ...form, author_role: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#050167]"
                  />
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImage}
                  className="px-6 py-2.5 rounded-xl bg-[#050167] hover:bg-[#001f3f] text-[#40ffa7] font-black text-xs transition-all shadow-md active:scale-95 disabled:opacity-50"
                >
                  {saving
                    ? 'Saving...'
                    : form.status === 'draft'
                      ? editingPost
                        ? 'Update Draft'
                        : 'Save as Draft'
                      : editingPost
                        ? 'Update Live Page'
                        : 'Publish Live Page'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
