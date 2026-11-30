import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { BASE_URL, PAGE_SEO } from '../../seo/seoConfig';

/**
 * Senior SEO & Structured Data Head Manager
 * Dynamically updates per-page Title, Meta Description, Canonical Link, Robots, OpenGraph, and JSON-LD Schema.
 */
export const SEO = ({
  title,
  exactTitle = false,
  description,
  keywords = null,
  canonicalPath,
  canonicalUrlOverride = null,
  robots,
  ogType = 'website',
  ogImage = null,
  ogImageAlt = null,
  articlePublishedTime = null,
  articleModifiedTime = null,
  articleSection = null,
  schemaJson = null
}) => {
  const location = useLocation();
  const currentPath = canonicalPath || location.pathname;
  const config = PAGE_SEO[currentPath] || PAGE_SEO[location.pathname] || {};

  const resolvedTitle = title || config.title || 'Online Tutoring UK | GCSE & A-Level Tutors | Beacon Bridge Academics';
  const resolvedDesc = description || config.description || 'Premier online tutoring for UK GCSEs, A-Levels, and international curricula. Learn with expert tutors through interactive virtual classrooms at Beacon Bridge Academics.';
  const resolvedRobots = robots || config.robots || 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  const resolvedImage = ogImage || config.ogImage || `${BASE_URL}/hero/slide-live-lessons.jpg`;
  const resolvedImageAlt = ogImageAlt || config.ogImageAlt || resolvedTitle;
  const resolvedSchema = schemaJson || config.schema || null;

  const canonicalUrl = canonicalUrlOverride || config.canonicalUrl || `${BASE_URL}${currentPath === '/' ? '/' : currentPath}`;

  useEffect(() => {
    // 1. Update Document Title (respect exactTitle when an editor explicitly crafts an SEO title tag)
    const formattedTitle =
      exactTitle || resolvedTitle.includes('Beacon Bridge')
        ? resolvedTitle
        : `${resolvedTitle} | Beacon Bridge Academics`;
    document.title = formattedTitle;

    // Helper to create or update meta tag
    const setMetaTag = (attribute, attrValue, content) => {
      if (!content) return;
      let el = document.querySelector(`meta[${attribute}="${attrValue}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attribute, attrValue);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    // 2. Meta Description, Keywords & Robots
    setMetaTag('name', 'description', resolvedDesc);
    if (keywords) {
      setMetaTag('name', 'keywords', keywords);
    }
    setMetaTag('property', 'og:description', resolvedDesc);
    setMetaTag('name', 'twitter:description', resolvedDesc);
    setMetaTag('name', 'robots', resolvedRobots);

    // 3. Open Graph & Twitter Cards
    setMetaTag('property', 'og:title', formattedTitle);
    setMetaTag('name', 'twitter:title', formattedTitle);
    setMetaTag('property', 'og:url', canonicalUrl);
    setMetaTag('name', 'twitter:url', canonicalUrl);
    setMetaTag('property', 'og:type', ogType);
    setMetaTag('property', 'og:image', resolvedImage);
    setMetaTag('property', 'og:image:alt', resolvedImageAlt);
    setMetaTag('name', 'twitter:image', resolvedImage);
    if (articlePublishedTime) {
      setMetaTag('property', 'article:published_time', articlePublishedTime);
    }
    if (articleModifiedTime) {
      setMetaTag('property', 'article:modified_time', articleModifiedTime);
    }
    if (articleSection) {
      setMetaTag('property', 'article:section', articleSection);
    }

    // 4. Canonical & Hreflang Link Tags (Always self-referencing to the active route)
    let canonicalEl = document.querySelector('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute('href', canonicalUrl);

    document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((el) => {
      el.setAttribute('href', canonicalUrl);
    });

    // 5. JSON-LD Structured Data Schema Tag
    const SCHEMA_ID = 'bb-page-schema';
    
    // Remove any legacy / duplicate static schemas that don't match this page
    const existingSchemas = document.head.querySelectorAll('script[type="application/ld+json"]');
    existingSchemas.forEach((script) => {
      if (script.id !== SCHEMA_ID) {
        script.remove();
      }
    });

    let schemaEl = document.getElementById(SCHEMA_ID);
    if (resolvedSchema) {
      if (!schemaEl) {
        schemaEl = document.createElement('script');
        schemaEl.id = SCHEMA_ID;
        schemaEl.type = 'application/ld+json';
        document.head.appendChild(schemaEl);
      }
      schemaEl.textContent = JSON.stringify(resolvedSchema, null, 2);
    } else if (schemaEl) {
      schemaEl.remove();
    }
  }, [
    resolvedTitle,
    exactTitle,
    resolvedDesc,
    keywords,
    canonicalUrl,
    resolvedRobots,
    ogType,
    resolvedImage,
    resolvedImageAlt,
    articlePublishedTime,
    articleModifiedTime,
    articleSection,
    resolvedSchema
  ]);

  return null;
};
