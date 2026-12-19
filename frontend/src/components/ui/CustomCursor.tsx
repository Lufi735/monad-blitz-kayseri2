'use client';

import { useEffect, useRef, useState } from 'react';

const INTERACTIVE_SELECTOR = 'a, button, input, select, textarea, [role="button"]';

export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const pointerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const isFine = window.matchMedia('(pointer: fine)').matches;
    if (!isFine) return;

    setEnabled(true);
    document.documentElement.classList.add('custom-cursor-active');

    let lastX = -100;
    let lastY = -100;
    let hovering = false;
    let pressed = false;
    let visible = false;

    const applyTransform = () => {
      const el = pointerRef.current;
      if (!el) return;
      const scale = pressed ? 0.88 : hovering ? 1.08 : 1;
      el.style.transform = `translate3d(${lastX}px, ${lastY}px, 0) scale(${scale})`;
    };

    const onMouseMove = (e: MouseEvent) => {
      lastX = e.clientX;
      lastY = e.clientY;
      const target = e.target as HTMLElement | null;
      hovering = Boolean(target?.closest(INTERACTIVE_SELECTOR));

      if (!visible && pointerRef.current) {
        visible = true;
        pointerRef.current.style.opacity = '1';
      }
      applyTransform();
    };

    const onMouseDown = () => {
      pressed = true;
      applyTransform();
    };

    const onMouseUp = () => {
      pressed = false;
      applyTransform();
    };

    const onMouseLeave = () => {
      visible = false;
      if (pointerRef.current) pointerRef.current.style.opacity = '0';
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mousedown', onMouseDown, { passive: true });
    window.addEventListener('mouseup', onMouseUp, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('mouseleave', onMouseLeave);
      document.documentElement.classList.remove('custom-cursor-active');
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      ref={pointerRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[9999] opacity-0 will-change-transform"
      style={{ transformOrigin: '2px 2px' }}
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        style={{ filter: 'drop-shadow(0 4px 10px rgba(25, 81, 252, 0.65))' }}
      >
        <defs>
          <linearGradient id="cursor-body-grad" x1="3" y1="2" x2="19" y2="20">
            <stop offset="0%" stopColor="#cbe9fd" />
            <stop offset="48%" stopColor="#3781fc" />
            <stop offset="100%" stopColor="#0b2cb1" />
          </linearGradient>
        </defs>
        <path
          d="M4.2 3.2L19.4 10.6L12.3 12.8L9.6 19.8L4.2 3.2Z"
          fill="url(#cursor-body-grad)"
          stroke="#ffffff"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="5.4" cy="4.4" r="1.15" fill="#ffffff" />
      </svg>
    </div>
  );
}
