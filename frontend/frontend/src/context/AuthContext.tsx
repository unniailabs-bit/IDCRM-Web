import { createContext, useState, useEffect, ReactNode } from 'react';
import { UserRole } from '../routes/routeConfig';

interface AuthContextType {
  isAuthenticated: boolean;
  userRole: UserRole | null;
  userData: any | null; // Add userData to store user-specific information
  login: (role: UserRole, userData: any) => void; // Modify login to accept userData
  logout: () => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

// QA-047: the console a user may open must come from the login token the server signed
// (and verifies on every API call), never from a value anyone can edit in localStorage.
// Map each token `role` claim to the web app's role name.
const TOKEN_ROLE_TO_USER_ROLE: Record<string, UserRole> = {
  superadmin: 'platform-admin',
  trust: 'super-admin',
  school: 'school-admin',
  teacher: 'teacher',
};

function decodeTokenPayload(token: string | null): any | null {
  if (!token) return null;
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

// Role carried by the stored token, or null if the token is missing, unreadable, expired
// or for a role the web app does not serve (e.g. parent).
export function roleFromStoredToken(): UserRole | null {
  const payload = decodeTokenPayload(localStorage.getItem('token'));
  if (!payload) return null;
  if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) return null;
  return TOKEN_ROLE_TO_USER_ROLE[payload.role] ?? null;
}

function clearStoredSession() {
  localStorage.removeItem('isAuthenticated');
  localStorage.removeItem('userRole');
  localStorage.removeItem('userData');
  localStorage.removeItem('token');
}

interface StoredSession {
  isAuthenticated: boolean;
  userRole: UserRole | null;
  userData: any | null;
}

// Restore a session only when the stored role agrees with the token's role.
// Anything else (edited role, missing role, missing/expired/foreign token) logs out.
function readStoredSession(): StoredSession {
  const loggedOut: StoredSession = { isAuthenticated: false, userRole: null, userData: null };
  let storedAuth = false;
  let storedUserData: any = null;
  try {
    storedAuth = JSON.parse(localStorage.getItem('isAuthenticated') || 'false') === true;
    storedUserData = JSON.parse(localStorage.getItem('userData') || 'null');
  } catch {
    clearStoredSession();
    return loggedOut;
  }
  const storedRole = localStorage.getItem('userRole');
  const tokenRole = roleFromStoredToken();

  if (storedAuth && tokenRole && storedRole === tokenRole) {
    return { isAuthenticated: true, userRole: tokenRole, userData: storedUserData };
  }
  if (storedAuth || storedRole || localStorage.getItem('token')) {
    if (storedAuth) console.warn('Stored session did not match its login token; logging out.');
    clearStoredSession();
  }
  return loggedOut;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialSession] = useState<StoredSession>(readStoredSession);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(initialSession.isAuthenticated);
  const [userRole, setUserRole] = useState<UserRole | null>(initialSession.userRole);
  const [userData, setUserData] = useState<any | null>(initialSession.userData);

  useEffect(() => {
    localStorage.setItem('isAuthenticated', JSON.stringify(isAuthenticated));
    if (userRole) {
      localStorage.setItem('userRole', userRole);
    } else {
      localStorage.removeItem('userRole');
    }
    if (userData) {
      localStorage.setItem('userData', JSON.stringify(userData));
    } else {
      localStorage.removeItem('userData');
    }
  }, [isAuthenticated, userRole, userData]);

  const logout = () => {
    setUserRole(null);
    setUserData(null); // Clear userData on logout
    setIsAuthenticated(false);
    clearStoredSession();
  };

  const login = (role: UserRole, userData: any) => {
    // Every login flow stores the server's token before calling login(); the role shown
    // must match the role inside that token.
    const tokenRole = roleFromStoredToken();
    if (tokenRole !== role) {
      console.error(`Login role "${role}" does not match the login token ("${tokenRole}"); refusing.`);
      logout();
      return;
    }
    setUserRole(role);
    setUserData(userData); // Set userData
    setIsAuthenticated(true);
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, userRole, userData, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
