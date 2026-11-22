import React from 'react';

function SvgIcon({ size = 18, className = '', children, fill = 'none', strokeWidth = '1.65' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/**
 * Hand-carved Vermilion Hanko Chop Seal (replaces boxed CSS rectangle)
 */
export function IconHankoSeal({ label = '9', size = 26, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      className={`hanko-seal-svg ${className}`}
      aria-hidden="true"
    >
      {/* Slightly irregular hand-carved vermilion stone perimeter */}
      <path
        d="M3.2 4.1 C8.5 3.1, 19.6 3.3, 24.4 4.0 C25.1 9.4, 24.9 18.8, 24.2 24.1 C18.8 24.9, 9.2 24.7, 3.8 24.2 C3.1 19.1, 3.0 9.6, 3.2 4.1 Z"
        stroke="currentColor"
        strokeWidth="1.9"
        fill="currentColor"
        fillOpacity="0.11"
      />
      {/* Carved inner seal frame with artisan corner nick */}
      <path
        d="M5.5 6.0 H21.8 V22.1 H5.6 V7.6"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeDasharray="16 2.2"
        opacity="0.78"
      />
      <text
        x="14"
        y="17.8"
        textAnchor="middle"
        fill="currentColor"
        fontFamily="var(--font-mono)"
        fontWeight="800"
        fontSize={String(label).length > 2 ? '8.5' : '11.2'}
        letterSpacing="-0.03em"
      >
        {label}
      </text>
    </svg>
  );
}

/**
 * Tine Pluck Crest with Acoustic Ripple Arcs
 */
export function IconPlay({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path
        d="M6.5 5.2 C6.5 4.3, 7.5 3.8, 8.3 4.3 L17.8 10.7 C18.5 11.2, 18.5 12.2, 17.8 12.7 L8.3 19.1 C7.5 19.6, 6.5 19.1, 6.5 18.2 Z"
        fill="currentColor"
        stroke="none"
      />
      <path d="M19.6 7.5 A6.8 6.8 0 0 1 19.6 16.5" strokeWidth="1.5" opacity="0.72" />
    </SvgIcon>
  );
}

/**
 * Twin Bamboo Damper Bars
 */
export function IconPause({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <rect x="6.5" y="4.5" width="3.6" height="15" rx="1.8" fill="currentColor" stroke="none" />
      <rect x="13.9" y="4.5" width="3.6" height="15" rx="1.8" fill="currentColor" stroke="none" />
      <line x1="5" y1="7" x2="19" y2="7" strokeWidth="1.2" opacity="0.45" />
    </SvgIcon>
  );
}

/**
 * Enso Brush Circle & Tray Skim Return
 */
export function IconRotateCcw({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M4.5 10.5 C5.4 6.2, 9.5 3.5, 14 4.1 C18.5 4.7, 21.3 8.9, 20.4 13.5 C19.5 18.1, 15 20.8, 10.2 19.9 C7.6 19.4, 5.5 17.6, 4.6 15.2" />
      <path d="M3.5 6.2 L4.4 10.9 L9.1 10.1" />
      <circle cx="12.4" cy="12" r="1.6" fill="currentColor" stroke="none" opacity="0.55" />
    </SvgIcon>
  );
}

/**
 * Crossed Bamboo Tuning Pins
 */
export function IconX({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M17.5 6.5 L6.5 17.5" />
      <path d="M6.5 6.5 L17.5 17.5" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" opacity="0.4" />
    </SvgIcon>
  );
}

/**
 * Ukigumo Marbling Ring & Resonant Soundhole Crest
 */
export function IconMusic({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <circle cx="12" cy="12" r="8.8" />
      <path d="M12 6.2 C15.4 6.2, 17.8 8.8, 17.2 12.2 C16.6 15.4, 13.6 17.8, 10.4 17.2 C7.5 16.7, 6.2 13.8, 6.8 11" />
      <circle cx="12" cy="12" r="2.3" fill="currentColor" stroke="none" />
    </SvgIcon>
  );
}

/**
 * Washi Accordion Folio Stack (Repertoire Library)
 */
export function IconLibrary({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M4.5 6.5 L11.5 4.2 L19.5 6.5 L12.5 8.8 Z" />
      <path d="M4.5 11.5 L12.5 13.8 L19.5 11.5" />
      <path d="M4.5 16.2 L12.5 18.5 L19.5 16.2" />
      <line x1="4.5" y1="6.5" x2="4.5" y2="16.2" />
      <line x1="19.5" y1="6.5" x2="19.5" y2="16.2" />
    </SvgIcon>
  );
}

/**
 * Three Ceramic Ink Bowls (Workshop Community Circle)
 */
export function IconUsers({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <circle cx="12" cy="7.2" r="3.6" />
      <circle cx="12" cy="7.2" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="7.2" cy="15.8" r="3.6" />
      <circle cx="7.2" cy="15.8" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="16.8" cy="15.8" r="3.6" />
      <circle cx="16.8" cy="15.8" r="1.2" fill="currentColor" stroke="none" />
    </SvgIcon>
  );
}

/**
 * Carved Artisan Hanko Stamp (Player Profile)
 */
export function IconUser({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <rect x="4.5" y="4.5" width="15" height="15" rx="3.2" />
      <circle cx="12" cy="10.2" r="2.4" />
      <path d="M8.2 16.2 C9.3 14.3, 14.7 14.3, 15.8 16.2" />
    </SvgIcon>
  );
}

/**
 * Suspended Brass Acoustic Capsule (Microphone Active)
 */
export function IconMic({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <rect x="9.2" y="3.5" width="5.6" height="10.2" rx="2.8" />
      <line x1="9.5" y1="7.2" x2="14.5" y2="7.2" strokeWidth="1.2" opacity="0.65" />
      <path d="M5.8 10.5 A6.2 6.2 0 0 0 18.2 10.5" />
      <line x1="12" y1="16.8" x2="12" y2="20.2" />
      <line x1="8.8" y1="20.2" x2="15.2" y2="20.2" />
    </SvgIcon>
  );
}

/**
 * Muted Acoustic Capsule
 */
export function IconMicOff({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <line x1="3.5" y1="3.5" x2="20.5" y2="20.5" />
      <path d="M9.2 9.2 V10.8 A2.8 2.8 0 0 0 14.2 12.5" />
      <path d="M14.8 9.2 V6.3 A2.8 2.8 0 0 0 9.6 4.8" />
      <path d="M5.8 10.5 A6.2 6.2 0 0 0 16.4 14.8" />
      <line x1="12" y1="16.8" x2="12" y2="20.2" />
      <line x1="8.8" y1="20.2" x2="15.2" y2="20.2" />
    </SvgIcon>
  );
}

export function IconChevronLeft({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M14.5 17.5 L8.5 12 L14.5 6.5" />
      <circle cx="14.5" cy="12" r="1" fill="currentColor" stroke="none" opacity="0.45" />
    </SvgIcon>
  );
}

export function IconChevronRight({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M9.5 17.5 L15.5 12 L9.5 6.5" />
      <circle cx="9.5" cy="12" r="1" fill="currentColor" stroke="none" opacity="0.45" />
    </SvgIcon>
  );
}

export function IconChevronDown({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M6.5 9.5 L12 15 L17.5 9.5" />
    </SvgIcon>
  );
}

export function IconCheck({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M19.2 6.8 L10.1 16.5 L5.2 11.8" />
    </SvgIcon>
  );
}

/**
 * Unrolling Marbled Paper Print Sheet (Import / Share)
 */
export function IconUpload({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M5 14.5 C5 17.5, 6.2 19.2, 8.5 19.2 H17.5 C19.2 19.2, 20 18, 20 16.5 C20 15, 18.8 14.2, 17.4 14.2 H7.5" />
      <path d="M12 13.5 V4.5" />
      <path d="M8.5 8 L12 4.5 L15.5 8" />
    </SvgIcon>
  );
}

/**
 * Artisan Brass Magnifying Loupe
 */
export function IconSearch({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="M8.2 8.2 A3.6 3.6 0 0 1 13.2 8.2" strokeWidth="1.2" opacity="0.55" />
      <path d="M15.8 15.8 L20.4 20.4" strokeWidth="2.1" />
    </SvgIcon>
  );
}

/**
 * Japanese Folding Fan (Sensu) Swirling Water
 */
export function IconShuffle({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M12 19.5 L4.2 9.5 A10.5 10.5 0 0 1 19.8 9.5 Z" />
      <line x1="12" y1="19.5" x2="12" y2="6.2" strokeWidth="1.2" opacity="0.6" />
      <line x1="12" y1="19.5" x2="7.8" y2="7.4" strokeWidth="1.2" opacity="0.6" />
      <line x1="12" y1="19.5" x2="16.2" y2="7.4" strokeWidth="1.2" opacity="0.6" />
    </SvgIcon>
  );
}

/**
 * Morning Sun over Still Water Tray
 */
export function IconSun({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <circle cx="12" cy="10.5" r="4.2" />
      <path d="M12 3.2 V4.6" />
      <path d="M6.4 5.8 L7.4 6.8" />
      <path d="M17.6 5.8 L16.6 6.8" />
      <path d="M4.2 11 H5.6" />
      <path d="M18.4 11 H19.8" />
      <path d="M4.5 17.2 C7.5 16.3, 10.5 18.1, 13.5 17.2 C15.8 16.5, 17.8 17.4, 19.5 17.2" />
      <path d="M6.8 20.1 H17.2" strokeWidth="1.3" opacity="0.65" />
    </SvgIcon>
  );
}

/**
 * Evening Lamp Crescent & Floating Ink Ring
 */
export function IconMoon({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M13.5 4.2 A6.4 6.4 0 0 0 19.8 12.6 A7.8 7.8 0 1 1 13.5 4.2 Z" />
      <ellipse cx="12" cy="19.8" rx="6.5" ry="1.4" strokeWidth="1.2" opacity="0.6" />
    </SvgIcon>
  );
}

/**
 * Shoji Workshop Window Frame (System Light)
 */
export function IconMonitor({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <line x1="12" y1="4.5" x2="12" y2="19.5" />
      <line x1="3.5" y1="12" x2="20.5" y2="12" />
    </SvgIcon>
  );
}

/**
 * Brass Bridge Pins & Tension Gauge
 */
export function IconSliders({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <line x1="4" y1="7.5" x2="20" y2="7.5" />
      <circle cx="9" cy="7.5" r="2.3" fill="currentColor" />
      <line x1="4" y1="16.5" x2="20" y2="16.5" />
      <circle cx="15" cy="16.5" r="2.3" fill="currentColor" />
    </SvgIcon>
  );
}

/**
 * Five-Tine Kalimba Comb & Walnut Bridge (Replaces generic House Icon)
 */
export function IconHome({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      {/* Walnut bridge bar */}
      <line x1="3.5" y1="5.2" x2="20.5" y2="5.2" strokeWidth="2.2" />
      {/* Five staggered spring-steel tines (longest in center) */}
      <line x1="5.5" y1="5.2" x2="5.5" y2="14.2" />
      <line x1="8.75" y1="5.2" x2="8.75" y2="16.8" />
      <line x1="12" y1="5.2" x2="12" y2="19.8" strokeWidth="2" />
      <line x1="15.25" y1="5.2" x2="15.25" y2="16.2" />
      <line x1="18.5" y1="5.2" x2="18.5" y2="13.5" />
    </SvgIcon>
  );
}

/**
 * Resonant Tine & Harmonic Wave (Tuning Bench)
 */
export function IconTuning({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      {/* Central steel tine */}
      <rect x="10.4" y="3.5" width="3.2" height="14.5" rx="1.6" />
      <line x1="6.5" y1="4.5" x2="17.5" y2="4.5" strokeWidth="1.8" />
      {/* Left & right acoustic wave arcs */}
      <path d="M6.8 9.2 A4.5 4.5 0 0 0 6.8 15.2" strokeWidth="1.4" />
      <path d="M17.2 9.2 A4.5 4.5 0 0 1 17.2 15.2" strokeWidth="1.4" />
      <circle cx="12" cy="20.4" r="1.1" fill="currentColor" stroke="none" />
    </SvgIcon>
  );
}

export function IconPlus({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </SvgIcon>
  );
}

export function IconTrash({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M4 6.5h16" />
      <path d="M18 6.5v13a1.8 1.8 0 0 1-1.8 1.8H7.8A1.8 1.8 0 0 1 6 19.5v-13" />
      <path d="M9 6.5V4.6c0-.8.7-1.4 1.5-1.4h3c.8 0 1.5.6 1.5 1.4v1.9" />
    </SvgIcon>
  );
}

export function IconArrowUp({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="m6 11.5 6-6 6 6" />
      <path d="M12 18.5V5.5" />
    </SvgIcon>
  );
}

export function IconArrowDown({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M12 5.5v13" />
      <path d="m18 12.5-6 6-6-6" />
    </SvgIcon>
  );
}

/**
 * Dual Opposing Tine Swap Arrows (Flip Upper / Lower Tiers)
 */
export function IconSwapVertical({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M7.5 4.5v15" />
      <path d="M4.2 7.8 7.5 4.5l3.3 3.3" />
      <path d="M16.5 19.5v-15" />
      <path d="m13.2 16.2 3.3 3.3 3.3-3.3" />
    </SvgIcon>
  );
}

/**
 * Simple Acoustic Loop Arrows
 */
export function IconLoop({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <path d="M17 2.5l3.5 3.5-3.5 3.5" />
      <path d="M3.5 11.5V9.5A3.5 3.5 0 0 1 7 6h13.5" />
      <path d="M7 21.5 3.5 18 7 14.5" />
      <path d="M20.5 12.5v2A3.5 3.5 0 0 1 17 18H3.5" />
    </SvgIcon>
  );
}

/**
 * Suminagashi Concentric Ink Bloom Medallion (Summary Mastery Seal)
 */
export function IconStar({ size = 24, filled = false, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <circle
        cx="12"
        cy="12"
        r="9.2"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? '0.18' : '0'}
      />
      <path
        d="M12 5.6 C15.8 5.4, 18.6 8.3, 18.3 12.1 C18.0 15.8, 15.1 18.5, 11.5 18.3 C8.1 18.1, 5.5 15.2, 5.7 11.8 C5.9 8.2, 8.6 5.8, 12 5.6 Z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? '0.36' : '0'}
      />
      <circle
        cx="12"
        cy="12"
        r="3.2"
        fill={filled ? 'currentColor' : 'none'}
      />
    </SvgIcon>
  );
}

export function IconDisc({ size = 18, className }) {
  return (
    <SvgIcon size={size} className={className}>
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="12" cy="12" r="4.5" strokeDasharray="3 2" />
      <circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none" />
    </SvgIcon>
  );
}

/**
 * Luthier Brass Kalimba Tuning Mallet
 */
export function IconHammer({ size = 16, className }) {
  return (
    <SvgIcon size={size} className={className}>
      {/* Turned wooden handle */}
      <line x1="12" y1="8.5" x2="12" y2="20.5" strokeWidth="2" />
      {/* Double-headed brass tapping bar */}
      <rect x="5.5" y="4.5" width="13" height="4.2" rx="1.4" fill="currentColor" fillOpacity="0.22" />
      <line x1="8" y1="4.5" x2="8" y2="8.7" strokeWidth="1.2" />
      <line x1="16" y1="4.5" x2="16" y2="8.7" strokeWidth="1.2" />
    </SvgIcon>
  );
}
