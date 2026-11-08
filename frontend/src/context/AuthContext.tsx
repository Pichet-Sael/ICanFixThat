import React, { createContext, useState, useContext, useEffect } from 'react';
import Cookies from 'js-cookie';
import axios from 'axios';

interface User {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  role_name: string;
  roleId: number;
  line_user_id?: string;
  line_display_name?: string;
  line_picture_url?: string;
  permissions: string[];
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (token: string, user: User) => void;
  logout: () => void;
  updateUserInfo: (user: Partial<User>) => void;
  refreshUser: () => Promise<User | null>;
  isAuthenticated: boolean;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async (): Promise<User | null> => {
    try {
      const response = await axios.get('/api/me');
      if (response.data.status === 'success' && response.data.user) {
        const freshUser: User = response.data.user;
        setUser(freshUser);
        Cookies.set('user', JSON.stringify(freshUser), { sameSite: 'lax', secure: window.location.protocol === 'https:' });
        return freshUser;
      }
    } catch (err) {
      console.error('❌ Profile sync error :', err);
    }
    return null;
  };

  useEffect(() => {
    const savedToken = Cookies.get('token');
    const savedUser = Cookies.get('user');
    
    if (savedToken && savedUser) {
      setToken(savedToken);
      try {
        const parsedUser = JSON.parse(savedUser);
        setUser(parsedUser);

        const isExemptSync = window.location.pathname.startsWith('/error') || 
                             window.location.pathname === '/login' ||
                             window.location.pathname === '/request' ||
                             window.location.pathname === '/request-tracking';
        if (!isExemptSync) {
          refreshUser();
        }
      } catch (e) {
        console.error('Error parsing user cookie:', e);
      }
    }
    setLoading(false);
  }, []);

  const login = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
    
    Cookies.set('token', newToken, { sameSite: 'lax', secure: window.location.protocol === 'https:' });
    Cookies.set('user', JSON.stringify(newUser), { sameSite: 'lax', secure: window.location.protocol === 'https:' });
  };

  const updateUserInfo = (newUser: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return (newUser as User);
      const merged: User = {
        ...prev,
        ...newUser,
        permissions: (newUser.permissions && newUser.permissions.length > 0) ? newUser.permissions : prev.permissions
      };
      Cookies.set('user', JSON.stringify(merged), { sameSite: 'lax', secure: window.location.protocol === 'https:' });
      return merged;
    });
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    Cookies.remove('token');
    Cookies.remove('user');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, updateUserInfo, refreshUser, isAuthenticated: !!token, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
