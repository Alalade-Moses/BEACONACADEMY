import React from 'react';
import { Link } from 'react-router-dom';
import { SEO } from '../../components/common/SEO';
import { ArrowLeft, BookOpen, CalendarCheck, Home, Newspaper } from 'lucide-react';

export const NotFoundPage = () => {
  return (
    <div className="min-h-[72vh] bg-gradient-to-b from-[#f0faff] to-white flex items-center justify-center px-4 py-20">
      <SEO
        title="Page Not Found (404) | Beacon Bridge Academics"
        description="The page you requested could not be found on Beacon Bridge Academics."
        robots="noindex, nofollow"
      />
      <div className="max-w-xl w-full bg-white rounded-3xl border border-[#050167]/15 shadow-xl p-8 sm:p-12 text-center space-y-6">
        <div className="inline-flex items-center justify-center px-4 py-1.5 rounded-full bg-[#050167]/10 text-[#050167] text-xs font-black uppercase tracking-widest">
          404 &bull; Page Not Found
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-[#001f3f] tracking-tight">
          We couldn&apos;t find that page
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          The link may have been moved, renamed, or mistyped. Explore our main pages below to find the tutoring programme, article, or consultation page you need.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#050167] hover:bg-[#001f3f] text-[#40ffa7] font-bold text-sm shadow-md transition-all"
          >
            <Home className="w-4 h-4" />
            <span>Return Home</span>
          </Link>
          <Link
            to="/curriculum"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#f0faff] hover:bg-[#40ffa7]/25 text-[#050167] font-bold text-sm border border-[#050167]/15 transition-all"
          >
            <BookOpen className="w-4 h-4" />
            <span>Explore Curriculum</span>
          </Link>
          <Link
            to="/blog"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-sm border border-slate-200 transition-all"
          >
            <Newspaper className="w-4 h-4 text-[#050167]" />
            <span>Academic Blog</span>
          </Link>
          <Link
            to="/book-consultation"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-sm border border-slate-200 transition-all"
          >
            <CalendarCheck className="w-4 h-4 text-emerald-600" />
            <span>Free Consultation</span>
          </Link>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={() => window.history.back()}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#050167] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Go Back</span>
          </button>
        </div>
      </div>
    </div>
  );
};
