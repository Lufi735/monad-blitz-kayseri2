'use client';

import { useRef, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { cn } from './cn';

export type GlassCardVariant = 'default' | 'cobalt' | 'violet' | 'danger';

export interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: GlassCardVariant;
  padded?: boolean;
  interactive?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<GlassCardVariant, string> = {
  default: 'glass-card',
  cobalt: 'glass-card-cobalt',
  violet: 'glass-card-violet',
  danger: 'reject-glow',
};

export function GlassCard({
  variant = 'default',
  padded = true,
  interactive = true,
  className,
  onMouseEnter,
  onMouseMove,
  onMouseLeave,
  children,
  ...props
}: GlassCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  const handleMouseEnter = (e: MouseEvent<HTMLDivElement>) => {
    if (interactive && cardRef.current) {
      cardRef.current.style.transition =
        'transform 140ms cubic-bezier(0.22, 1, 0.36, 1), border-color 220ms ease, box-shadow 220ms ease';
    }
    onMouseEnter?.(e);
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (interactive && cardRef.current) {
      const el = cardRef.current;
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rotateY = (px - 0.5) * 6.5;
        const rotateX = (0.5 - py) * 5.5;
        el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
        el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
        el.style.transform = `perspective(960px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translate3d(0, -4px, 0) scale(1.012)`;
      }
    }
    onMouseMove?.(e);
  };

  const handleMouseLeave = (e: MouseEvent<HTMLDivElement>) => {
    if (interactive && cardRef.current) {
      const el = cardRef.current;
      el.style.transition =
        'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), border-color 280ms ease, box-shadow 280ms ease';
      el.style.transform =
        'perspective(960px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0) scale(1)';
    }
    onMouseLeave?.(e);
  };

  return (
    <div
      ref={cardRef}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={cn(
        'rounded-2xl transition-colors duration-200',
        VARIANT_CLASSES[variant],
        interactive && 'glass-tilt-card',
        padded && 'p-5 sm:p-6',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function GlassCardHeader({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('mb-4 flex flex-wrap items-start justify-between gap-3', className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function GlassCardTitle({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        'heading-display text-xl font-extrabold tracking-tight text-white sm:text-2xl',
        className,
      )}
      {...props}
    >
      {children}
    </h3>
  );
}

export function GlassCardDescription({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn('mt-1 text-sm leading-relaxed text-slate-300', className)}
      {...props}
    >
      {children}
    </p>
  );
}

export function GlassCardContent({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('space-y-4', className)} {...props}>
      {children}
    </div>
  );
}
