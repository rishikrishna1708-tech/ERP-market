import { useState, useEffect, useCallback, useRef } from 'react';
import { User } from 'firebase/auth';
import { getApp, getApps } from 'firebase/app';
import { auth } from '../lib/firebase';

interface UserWithRole extends User {
  role?: string;
  permissions?: string[];
}

export function useAuth() {
  const [user, setUser] = useState<UserWithRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isInitialized = useRef(false);

  useEffect(() => {
    // Only set up auth state changed once
    if (isInitialized.current) return;
    isInitialized.current = true;

    const authInstance = auth;
    if (!authInstance) {
      setLoading(false);
      return;
    }

    const unsubscribe = authInstance.onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        // Get the ID token to extract custom claims
        try {
          const idTokenResult = await firebaseUser.getIdTokenResult();
          const customClaims = idTokenResult.claims;

          setUser({
            ...firebaseUser,
            role: (customClaims?.role as string) || 'CASHIER',
            permissions: (customClaims?.permissions as string[]) || [],
          });
        } catch (err) {
          console.error('Error getting user claims:', err);
          setUser({
            ...firebaseUser,
            role: 'CASHIER',
            permissions: [],
          });
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Ensure loading completes after auth check
  useEffect(() => {
    const checkLoading = setTimeout(() => {
      if (loading) setLoading(false);
    }, 1000);
    return () => clearTimeout(checkLoading);
  }, [loading]);

  const signOut = useCallback(async () => {
    try {
      if (!auth) return;
      await auth.signOut();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sign out');
    }
  }, []);

  const hasPermission = useCallback((permission: string) => {
    return user?.permissions?.includes(permission) || false;
  }, [user]);

  const hasRole = useCallback((role: string) => {
    return user?.role === role;
  }, [user]);

  const hasAnyRole = useCallback((roles: string[]) => {
    return user?.role ? roles.includes(user.role) : false;
  }, [user]);

  return {
    user,
    loading,
    error,
    signOut,
    hasPermission,
    hasRole,
    hasAnyRole,
    isAuthenticated: !!user,
  };
}

export type { UserWithRole };