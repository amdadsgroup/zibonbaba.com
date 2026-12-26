'use client';

import React from 'react';
import { X } from 'lucide-react';

export type GlassVariant = 'primary' | 'secondary' | 'elevated' | 'subtle' | 'nav' | 'modal';

const VARIANT_CLASSES: Record<GlassVariant, string> = {
  primary: 'glass-primary',
  secondary: 'glass-secondary',
  elevated: 'glass-elevated',
  subtle: 'glass-subtle',
  nav: 'glass-nav',
  modal: 'glass-modal'
};

interface GlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: GlassVariant;
  interactive?: boolean;
}

export function GlassSurface({
  variant = 'primary',
  interactive = false,
  className = '',
  children,
  ...props
}: GlassSurfaceProps) {
  return (
    <div
      className={`${VARIANT_CLASSES[variant]} rounded-2xl ${
        interactive ? 'transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'primary' | 'secondary' | 'subtle';
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  interactive?: boolean;
}

export function GlassCard({
  variant = 'primary',
  title,
  subtitle,
  action,
  interactive = false,
  className = '',
  children,
  ...props
}: GlassCardProps) {
  return (
    <GlassSurface
      variant={variant}
      interactive={interactive}
      className={`p-5 ${className}`}
      {...props}
    >
      {(title || action) && (
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            {title && <h3 className="text-base font-bold text-[#1F2937]">{title}</h3>}
            {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </GlassSurface>
  );
}

interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
}

export function GlassButton({
  variant = 'primary',
  className = '',
  children,
  ...props
}: GlassButtonProps) {
  const styles = {
    primary:
      'bg-[#FFC107] hover:bg-[#FFB800] text-[#1F2937] font-bold shadow-sm border border-[#FFB800]/60',
    secondary:
      'glass-elevated hover:bg-white text-[#1F2937] font-semibold border border-gray-200/80',
    ghost: 'bg-transparent hover:bg-white/60 text-[#1F2937] font-medium',
    danger: 'bg-[#EF4444] hover:bg-red-600 text-white font-semibold shadow-sm'
  }[variant];

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${styles} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

interface GlassModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export function GlassModal({ open, onClose, title, children }: GlassModalProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="glass-modal rounded-2xl w-full max-w-lg overflow-hidden animate-slide-up">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200/70">
          <h3 className="text-base font-bold text-[#1F2937]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-gray-500 hover:text-[#1F2937] hover:bg-white/70 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

interface GlassInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
}

export function GlassInput({ label, error, icon, id, className = '', ...props }: GlassInputProps) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-[#1F2937]">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">{icon}</span>}
        <input
          id={id}
          className={`w-full glass-input rounded-xl py-2.5 text-sm text-[#1F2937] placeholder-gray-400 ${
            icon ? 'pl-10 pr-4' : 'px-3.5'
          } ${className}`}
          {...props}
        />
      </div>
      {error && <p className="text-xs font-medium text-[#EF4444]">{error}</p>}
    </div>
  );
}

interface GlassSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
}

export function GlassSelect({ label, id, className = '', children, ...props }: GlassSelectProps) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-[#1F2937]">
          {label}
        </label>
      )}
      <select
        id={id}
        className={`w-full glass-input rounded-xl px-3.5 py-2.5 text-sm text-[#1F2937] ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}

export function GlassBadge({
  tone = 'neutral',
  className = '',
  children
}: {
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger';
  className?: string;
  children: React.ReactNode;
}) {
  const styles = {
    neutral: 'bg-gray-100/80 text-gray-700 border-gray-200/80',
    primary: 'bg-[#FFC107]/20 text-amber-900 border-[#FFC107]/40',
    success: 'bg-[#22C55E]/15 text-emerald-800 border-[#22C55E]/30',
    warning: 'bg-[#F59E0B]/15 text-amber-800 border-[#F59E0B]/30',
    danger: 'bg-[#EF4444]/15 text-red-700 border-[#EF4444]/30'
  }[tone];

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles} ${className}`}
    >
      {children}
    </span>
  );
}

export function GlassStatCard({
  label,
  value,
  hint,
  icon,
  className = ''
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <GlassSurface variant="secondary" interactive className={`p-5 ${className}`}>
      <div className="flex items-center justify-between text-gray-500 mb-2">
        <span className="text-xs font-bold uppercase tracking-wider">{label}</span>
        {icon}
      </div>
      <div className="text-2xl font-black text-[#1F2937]">{value}</div>
      {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
    </GlassSurface>
  );
}

export function GlassTable({
  className = '',
  children
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`glass-primary rounded-2xl overflow-hidden ${className}`}>
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

export function GlassEmptyState({
  title,
  description,
  icon,
  action
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <GlassSurface variant="subtle" className="p-8 text-center flex flex-col items-center justify-center gap-2">
      {icon && <div className="text-amber-500 mb-1">{icon}</div>}
      <p className="text-sm font-bold text-[#1F2937]">{title}</p>
      {description && <p className="text-xs text-gray-500 max-w-sm">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </GlassSurface>
  );
}

export function DashboardPageHeader({
  title,
  subtitle,
  badge,
  icon,
  actions
}: {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <GlassSurface
      variant="primary"
      className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3.5 min-w-0">
        {icon && (
          <div className="w-11 h-11 rounded-2xl bg-[#FFC107]/20 border border-[#FFC107]/40 text-amber-800 flex items-center justify-center shrink-0">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#1F2937] tracking-tight truncate">
              {title}
            </h1>
            {badge}
          </div>
          {subtitle && <p className="text-xs sm:text-sm text-gray-500 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </GlassSurface>
  );
}

export function DashboardChartCard({
  title,
  subtitle,
  action,
  className = '',
  children
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <GlassCard title={title} subtitle={subtitle} action={action} className={className}>
      {children}
    </GlassCard>
  );
}

export function DashboardLoadingState({
  label = 'Loading dashboard data...'
}: {
  label?: string;
}) {
  return (
    <GlassSurface variant="subtle" className="p-5 space-y-3" aria-busy="true" aria-label={label}>
      <div className="flex items-center justify-between">
        <div className="h-4 w-40 rounded bg-slate-200/80 animate-pulse" />
        <span className="text-[11px] font-medium text-slate-400">{label}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="h-16 rounded-xl bg-slate-200/60 animate-pulse" />
        <div className="h-16 rounded-xl bg-slate-200/60 animate-pulse" />
        <div className="h-16 rounded-xl bg-slate-200/60 animate-pulse" />
      </div>
      <div className="h-24 rounded-xl bg-slate-200/50 animate-pulse" />
    </GlassSurface>
  );
}

export function DashboardErrorState({
  message,
  onRetry
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <GlassSurface
      variant="subtle"
      className="p-6 border border-[#EF4444]/30 bg-[#EF4444]/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <p className="text-xs sm:text-sm font-semibold text-[#EF4444]">{message}</p>
      {onRetry && (
        <GlassButton variant="secondary" onClick={onRetry} className="text-xs px-3 py-1.5 shrink-0">
          Try Again
        </GlassButton>
      )}
    </GlassSurface>
  );
}
