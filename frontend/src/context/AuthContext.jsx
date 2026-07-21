import React, { createContext, useContext, useState, useCallback } from 'react';
import { api } from '../api.js';

const AuthContext = createContext(null);

const ROLE_LABELS = {
  project_lead: 'Project Lead',
  director: 'Director',
  accountant: 'Accountant',
  cashier: 'Cashier',
  auditor: 'Auditor',
  registry: 'Registry',
  hr: 'Human Resources',
  admin: 'Platform Admin',
  lab_analyst: 'Lab Analyst',
  quality_manager: 'Quality Manager',
  extension_officer: 'Extension Officer',
  information_officer: 'Information Officer',
  administration_officer: 'Administration',
  procurement_officer: 'Procurement',
  accountable_imprest_officer: 'Accountable Imprest Officer',
  payroll_officer: 'Payroll Officer',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('csir_iir_user');
    return raw ? JSON.parse(raw) : null;
  });
  const [institute, setInstitute] = useState(() => {
    const raw = localStorage.getItem('csir_iir_institute');
    return raw ? JSON.parse(raw) : null;
  });

  const login = useCallback(async (email, password) => {
    const data = await api.post('/auth/login', { email, password }, { isForm: false });
    localStorage.setItem('csir_iir_token', data.token);
    localStorage.setItem('csir_iir_user', JSON.stringify(data.user));
    localStorage.setItem('csir_iir_institute', JSON.stringify(data.institute));
    setUser(data.user);
    setInstitute(data.institute);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('csir_iir_token');
    localStorage.removeItem('csir_iir_user');
    localStorage.removeItem('csir_iir_institute');
    setUser(null);
    setInstitute(null);
  }, []);

  const clearMustReset = useCallback(() => {
    setUser(u => {
      const updated = { ...u, must_reset_password: false };
      localStorage.setItem('csir_iir_user', JSON.stringify(updated));
      return updated;
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, institute, login, logout, clearMustReset, roleLabel: user ? ROLE_LABELS[user.role] : null }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export { ROLE_LABELS };
