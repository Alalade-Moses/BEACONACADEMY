import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading, isAuthenticated, sessionVerified } = useAuth();
  const location = useLocation();

  if (loading || (isAuthenticated && !sessionVerified)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-600 font-medium animate-pulse">Authenticating access...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user?.role) && user?.role !== 'superadmin') {
    // Redirect to their own dashboard (blog_manager is strictly isolated to /blog-studio)
    const defaultDashboard =
      user?.role === 'blog_manager'
        ? '/blog-studio'
        : (user?.role === 'superadmin' || user?.role === 'admin')
          ? '/admin/dashboard'
          : `/${user?.role}/dashboard`;
    return <Navigate to={defaultDashboard} replace />;
  }

  return children;
};
