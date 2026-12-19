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
