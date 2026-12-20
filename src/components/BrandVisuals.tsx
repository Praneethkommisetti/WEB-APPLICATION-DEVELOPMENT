import React from 'react';

export function EssayCraftLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="ec-logo-grad" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#0E1424" stroke="url(#ec-logo-grad)" strokeWidth="2.5" strokeOpacity="0.65" />
      <circle cx="32" cy="32" r="21" stroke="url(#ec-logo-grad)" strokeWidth="2" strokeOpacity="0.35" />
      <path d="M32 14 L41 32 L35.5 46 L28.5 46 L23 32 Z" stroke="url(#ec-logo-grad)" strokeWidth="2.4" strokeLinejoin="round" fill="#080B14" />
      <line x1="32" y1="15" x2="32" y2="31" stroke="url(#ec-logo-grad)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="32" cy="33" r="3" fill="url(#ec-logo-grad)" />
    </svg>
  );
}

export function IntelligenceOrb({ size = 220, subtle = false }: { size?: number; subtle?: boolean }) {
  return (
    <div
      className="relative flex items-center justify-center select-none pointer-events-none orb-float"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 rounded-full blur-3xl aurora-drift"
        style={{
          background:
            'radial-gradient(circle at 35% 30%, rgba(139,92,246,0.52), rgba(34,211,238,0.28) 52%, transparent 74%)',
          opacity: subtle ? 0.45 : 0.72,
        }}
      />
      <div
        className="absolute rounded-full orb-spin"
        style={{
          width: size * 0.78,
          height: size * 0.78,
          background:
            'conic-gradient(from 0deg, rgba(139,92,246,0.72), rgba(34,211,238,0.65), rgba(99,102,241,0.38), rgba(139,92,246,0.72))',
          filter: 'blur(12px)',
          opacity: subtle ? 0.55 : 0.85,
        }}
      />
      <div
        className="relative rounded-full border border-white/40 dark:border-white/15 backdrop-blur-xl shadow-[inset_0_0_28px_rgba(34,211,238,0.28),0_12px_32px_rgba(99,102,241,0.28)] dark:shadow-[inset_0_0_36px_rgba(34,211,238,0.28),0_18px_50px_rgba(8,11,20,0.55)]"
        style={{
          width: size * 0.62,
          height: size * 0.62,
          background:
            'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.48) 0%, rgba(139,92,246,0.48) 32%, rgba(30,41,82,0.88) 74%, rgba(14,20,36,0.96) 100%)',
        }}
      >
        <div
          className="absolute rounded-full border border-cyan-300/30"
          style={{ inset: '14%' }}
        />
        <div
          className="absolute rounded-full border border-violet-300/25"
          style={{ inset: '28%' }}
        />
        <div
          className="absolute rounded-full"
          style={{
            top: '20%',
            left: '22%',
            width: '26%',
            height: '18%',
            background: 'radial-gradient(ellipse, rgba(255,255,255,0.72), transparent 75%)',
            transform: 'rotate(-24deg)',
          }}
        />
      </div>
    </div>
  );
}
