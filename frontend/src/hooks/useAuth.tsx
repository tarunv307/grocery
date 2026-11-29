import React, { createContext, useContext, useState, useEffect } from 'react';
import i18n from '../locales/i18n';
import { User } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('grocery_erp_token'));
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem('grocery_erp_user');
    return raw ? JSON.parse(raw) : null;
  });

  useEffect(() => {
    if (token) localStorage.setItem('grocery_erp_token', token);
    else localStorage.removeItem('grocery_erp_token');
  }, [token]);

  useEffect(() => {
    if (user) localStorage.setItem('grocery_erp_user', JSON.stringify(user));
    else localStorage.removeItem('grocery_erp_user');
  }, [user]);

  const login = async (username: string, password: string) => {
    const res = await api.login(username, password);
    setToken(res.access_token);
    setUser(res.user);
    if (res.user?.language) {
      i18n.changeLanguage(res.user.language);
      localStorage.setItem('grocery_erp_lang', res.user.language);
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('grocery_erp_token');
    localStorage.removeItem('grocery_erp_user');
  };

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated: !!token && !!user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
