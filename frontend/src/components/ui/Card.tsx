import React from 'react';

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  title?: string;
  action?: React.ReactNode;
}> = ({ children, className = '', title, action }) => (
  <div className={`bg-white border border-slate-200 rounded-lg shadow-xs ${className}`}>
    {(title || action) && (
      <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
        {title && <h3 className="text-sm font-semibold text-slate-900">{title}</h3>}
        {action && <div>{action}</div>}
      </div>
    )}
    <div className="p-5">{children}</div>
  </div>
);

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: 'green' | 'amber' | 'red' | 'slate' | 'blue';
}> = ({ children, variant = 'slate' }) => {
  const styles = {
    green: 'bg-green-50 text-green-800 border-green-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    red: 'bg-red-50 text-red-800 border-red-200',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
    blue: 'bg-blue-50 text-blue-800 border-blue-200',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${styles[variant]}`}>
      {children}
    </span>
  );
};

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  trend?: 'up' | 'down' | 'neutral';
}> = ({ label, value, subtext, icon }) => (
  <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs flex items-start justify-between gap-3">
    <div className="min-w-0">
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
      <p className="mt-1.5 text-xl font-bold text-slate-900 truncate">{value}</p>
      {subtext && <p className="mt-1 text-xs text-slate-500">{subtext}</p>}
    </div>
    {icon && (
      <div className="p-2.5 rounded-lg bg-green-50 text-green-700 border border-green-100 shrink-0">
        {icon}
      </div>
    )}
  </div>
);

export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-6 w-full' }) => (
  <div className={`animate-pulse bg-slate-200 rounded ${className}`} />
);
