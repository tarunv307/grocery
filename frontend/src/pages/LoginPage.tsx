import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, Lock, User } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Modal';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('owner');
  const [password, setPassword] = useState('Owner@2024');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username, password);
      navigate('/');
    } catch (err: any) {
      setError(err?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-sm p-7 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-green-700 text-white flex items-center justify-center">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Grocery ERP</h1>
            <p className="text-xs text-slate-500">Anna Kirana & Supermarket · Retail POS</p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Enter username"
            required
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            required
          />
          <Button type="submit" disabled={loading} className="w-full" size="lg">
            {loading ? 'Signing in...' : 'Sign In to Store ERP'}
          </Button>
        </form>

        <div className="pt-4 border-t border-slate-200 space-y-2">
          <p className="text-xs font-medium text-slate-500">Quick Credentials:</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setUsername('owner');
                setPassword('Owner@2024');
              }}
              className="text-left p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs cursor-pointer"
            >
              <span className="font-semibold text-slate-900 block">Owner</span>
              <span className="text-slate-500">owner / Owner@2024</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setUsername('cashier');
                setPassword('Cash@2024');
              }}
              className="text-left p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs cursor-pointer"
            >
              <span className="font-semibold text-slate-900 block">Cashier</span>
              <span className="text-slate-500">cashier / Cash@2024</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
