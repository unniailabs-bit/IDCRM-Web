import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { UserRole } from './routeConfig';

interface ProtectedRouteProps {
  children: JSX.Element;
  allowedRoles: UserRole[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { isAuthenticated, userRole } = useAuth();

  // QA-047: no role means no access (previously a missing role allowed every console)
  if (!isAuthenticated || !userRole) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(userRole)) {
    // Redirect to a 403 or unauthorized page, or a default dashboard for their role
    return <Navigate to="/unauthorized" replace />; // You might want to create an UnauthorizedPage
  }

  return children;
}
