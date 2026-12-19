import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary: 'cobalt-pill font-bold text-white',
  secondary:
    'border border-[#cbe9fd]/20 bg-white/[0.06] text-white hover:border-[#3781fc]/60 hover:bg-[#1951fc]/18 backdrop-blur-md',
  ghost:
    'border border-transparent bg-transparent text-slate-200 hover:bg-white/[0.07] hover:text-white',
  danger:
    'border border-red-400/50 bg-gradient-to-b from-red-500/85 to-red-700/90 text-white shadow-[inset_0_1px_0_rgba(254,202,202,0.45),0_10px_24px_-8px_rgba(239,68,68,0.55)] hover:from-red-500 hover:to-red-600',
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: 'h-9 rounded-xl px-3.5 text-xs gap-1.5',
  md: 'h-11 rounded-full px-5 text-sm gap-2',
  lg: 'h-12 rounded-full px-6 text-base gap-2.5',
};

function SpinnerSvg() {
  return (
    <svg
      className="h-4 w-4 animate-spin text-current"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"
      />
    </svg>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  leftIcon,
  rightIcon,
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={cn(
        'inline-flex items-center justify-center font-semibold tracking-tight transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3781fc] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-45',
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        className,
      )}
      {...props}
    >
      {loading ? <SpinnerSvg /> : leftIcon}
      <span>{children}</span>
      {!loading && rightIcon}
    </button>
  );
}
