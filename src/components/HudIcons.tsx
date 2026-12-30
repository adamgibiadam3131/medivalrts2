import type { BuildingType, UnitType } from '../game/types';

export function CoinIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <circle cx="10" cy="10" r="8" fill="#d99a1e" stroke="#6b4209" strokeWidth="1.4" />
      <circle cx="10" cy="10" r="5.5" fill="#f5c954" />
      <path d="M10 6v8M8 8.2h3.1a1.4 1.4 0 010 2.8H8.6a1.4 1.4 0 000 2.8H12" fill="none" stroke="#85510b" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function IncomeIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <path d="M10 17V5" stroke="#c89e46" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M10 12c-3 0-4.5-1.5-4.5-3.5C7.5 8.5 9 9.5 10 12zm0 0c3 0 4.5-1.5 4.5-3.5-2 0-3.5 1-4.5 3.5z" fill="#e5b94c" />
      <path d="M10 8.2c-2.6 0-4-1.3-4-3 1.8 0 3.2.9 4 3zm0 0c2.6 0 4-1.3 4-3-1.8 0-3.2.9-4 3z" fill="#63d18d" />
      <ellipse cx="10" cy="3.8" rx="1.5" ry="2.2" fill="#f5dc7b" />
    </svg>
  );
}

export function CapIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <rect x="2.5" y="10.5" width="7.2" height="6" rx="0.8" fill="#a8a093" stroke="#3c352d" strokeWidth="1.1" />
      <rect x="10.3" y="10.5" width="7.2" height="6" rx="0.8" fill="#8f877a" stroke="#3c352d" strokeWidth="1.1" />
      <rect x="6.4" y="4.2" width="7.2" height="6" rx="0.8" fill="#bfb6a8" stroke="#3c352d" strokeWidth="1.1" />
    </svg>
  );
}

export function PopIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <path d="M3 9.5L10 3.5l7 6v7H3v-7z" fill="#8a633b" stroke="#3a2716" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M2 10L10 3l8 7" fill="none" stroke="#d4aa63" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="8.2" y="11.2" width="3.6" height="5.3" rx="0.4" fill="#3a2414" />
    </svg>
  );
}

export function EmblemIcon({ color, className = 'h-4 w-4' }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <path d="M10 2L3.5 4.8v5.1c0 4 2.7 6.8 6.5 8.1 3.8-1.3 6.5-4.1 6.5-8.1V4.8L10 2z" fill={color} stroke="#231a12" strokeWidth="1.4" />
      <path d="M10 4.2l-4.2 1.8v3.7c0 2.8 1.7 4.9 4.2 6 2.5-1.1 4.2-3.2 4.2-6V6L10 4.2z" fill="rgba(255,255,255,0.16)" />
      <path d="M7.3 9.2h5.4M10 6.5v6.2" stroke="#f6e7c8" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function BuildingArt({ type, className = 'h-7 w-7' }: { type: BuildingType; className?: string }) {
  switch (type) {
    case 'castle':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="5" y="13" width="22" height="15" fill="#a8a092" stroke="#2c241c" strokeWidth="1.4" />
          <rect x="3" y="8" width="7" height="20" fill="#b7afa1" stroke="#2c241c" strokeWidth="1.3" />
          <rect x="22" y="8" width="7" height="20" fill="#9a9284" stroke="#2c241c" strokeWidth="1.3" />
          <path d="M2 9l4.5-6L11 9zM21 9l4.5-6L30 9z" fill="#3a6399" stroke="#24354d" strokeWidth="1.2" />
          <path d="M10 13l6-6 6 6z" fill="#4b79b5" stroke="#24354d" strokeWidth="1.2" />
          <rect x="13" y="20" width="6" height="8" rx="3" fill="#472d1b" />
        </svg>
      );
    case 'windmill':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <ellipse cx="16" cy="27" rx="12" ry="3.2" fill="#d9ad42" opacity="0.85" />
          <path d="M11 26L13 13h6l2 13z" fill="#c7bcab" stroke="#3a2f24" strokeWidth="1.3" />
          <path d="M12 13l4-4 4 4z" fill="#7d4a2b" stroke="#3a2415" strokeWidth="1.1" />
          <g stroke="#f5efe4" strokeWidth="2.2" strokeLinecap="round">
            <path d="M16 12L7 6M16 12l9 6M16 12l6-9M16 12l-6 9" />
          </g>
          <circle cx="16" cy="12" r="2" fill="#5c381f" />
        </svg>
      );
    case 'builder_hut':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="6" y="15" width="20" height="12" fill="#8f6339" stroke="#312012" strokeWidth="1.3" />
          <path d="M3 16L16 6l13 10z" fill="#b07c43" stroke="#3a2513" strokeWidth="1.3" />
          <rect x="13" y="20" width="6" height="7" fill="#3a2414" />
          <path d="M22 20l4-4" stroke="#d4d8dc" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'house':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="6" y="14" width="20" height="13" fill="#cfc3ae" stroke="#362b21" strokeWidth="1.3" />
          <path d="M4 15L16 5l12 10z" fill="#9a4431" stroke="#3d1b14" strokeWidth="1.3" />
          <rect x="10" y="18" width="4" height="4" fill="#f3c96b" />
          <rect x="18" y="20" width="5" height="7" fill="#4f311c" />
        </svg>
      );
    case 'outpost':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="7" y="14" width="18" height="14" fill="#8c8376" stroke="#2c261f" strokeWidth="1.3" />
          <path d="M5 14h22v-4h-4v2h-4v-2h-6v2H9v-2H5z" fill="#b0a798" stroke="#2c261f" strokeWidth="1.2" />
          <path d="M16 4v7" stroke="#4a311a" strokeWidth="1.5" />
          <path d="M16 4l7 2.5-7 2.5z" fill="#3b82f6" />
          <rect x="13.5" y="21" width="5" height="7" fill="#3c2616" />
        </svg>
      );
    case 'tower':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M10 28l1.5-18h9L22 28z" fill="#aba396" stroke="#2e2720" strokeWidth="1.3" />
          <path d="M8.5 11h15V6.5h-3v2h-3v-2h-3v2h-3v-2h-3z" fill="#bfb7aa" stroke="#2e2720" strokeWidth="1.2" />
          <rect x="14.5" y="14" width="3" height="5" rx="1" fill="#2b231c" />
        </svg>
      );
    case 'watchtower':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M11 28L13 12h6l2 16z" fill="#9a7248" stroke="#302011" strokeWidth="1.3" />
          <rect x="8.5" y="8" width="15" height="6" fill="#b88854" stroke="#302011" strokeWidth="1.2" />
          <path d="M7 9l9-6 9 6z" fill="#466b96" stroke="#1f3147" strokeWidth="1.2" />
          <circle cx="16" cy="11" r="1.6" fill="#fde68a" />
        </svg>
      );
    case 'barracks':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="4" y="13" width="24" height="14" fill="#9e9587" stroke="#2c251e" strokeWidth="1.3" />
          <path d="M3 13l13-7 13 7z" fill="#6b4b32" stroke="#2f2014" strokeWidth="1.2" />
          <path d="M12 24l8-8M20 24l-8-8" stroke="#d9e0e6" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'stables':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="4" y="15" width="24" height="12" fill="#8b5b33" stroke="#2d1c0f" strokeWidth="1.3" />
          <path d="M2 16l14-9 14 9z" fill="#b88446" stroke="#3a2512" strokeWidth="1.3" />
          <path d="M11 27v-7a5 5 0 0110 0v7" fill="#3a2414" />
          <path d="M14 14l2-3 2 3" fill="none" stroke="#f5deb3" strokeWidth="1.3" />
        </svg>
      );
    case 'siege_workshop':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="4" y="14" width="24" height="13" fill="#6f665a" stroke="#24201b" strokeWidth="1.3" />
          <path d="M3 15l13-8 13 8z" fill="#8f432b" stroke="#36180f" strokeWidth="1.2" />
          <circle cx="12" cy="23" r="3.5" fill="none" stroke="#d6b47c" strokeWidth="1.6" />
          <path d="M18 24l7-8" stroke="#c99c58" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'harbor':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="3" y="22" width="26" height="6" fill="#2c7ea1" />
          <rect x="5" y="17" width="22" height="5" fill="#9a6b3e" stroke="#352210" strokeWidth="1.1" />
          <path d="M16 5v12M12 10h8M11 16c1.5 2 8.5 2 10 0" fill="none" stroke="#dbeafe" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'sea_mine':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="17" r="7.5" fill="#3a4047" stroke="#181c20" strokeWidth="1.3" />
          <g stroke="#d1d5db" strokeWidth="1.7" strokeLinecap="round">
            <path d="M16 6v3M16 25v3M5 17h3M24 17h3M8.5 9.5l2 2M21.5 22.5l2 2M23.5 9.5l-2 2M10.5 22.5l-2 2" />
          </g>
          <circle cx="16" cy="17" r="2" fill="#ef4444" />
        </svg>
      );
    case 'hospital':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="5" y="12" width="22" height="16" fill="#ded7ca" stroke="#3c342b" strokeWidth="1.3" />
          <path d="M3 13l13-7 13 7z" fill="#b44646" stroke="#451919" strokeWidth="1.2" />
          <path d="M16 15v9M11.5 19.5h9" stroke="#dc2626" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'spell_factory':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M10 28l2-14h8l2 14z" fill="#5e5273" stroke="#241e30" strokeWidth="1.3" />
          <path d="M9 14l7-9 7 9z" fill="#6d28d9" stroke="#2e1065" strokeWidth="1.2" />
          <polygon points="16,2 19,6 16,10 13,6" fill="#7dd3fc" stroke="#0c4a6e" strokeWidth="0.9" />
        </svg>
      );
    case 'armory':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="5" y="14" width="22" height="13" fill="#6e6b66" stroke="#22201d" strokeWidth="1.3" />
          <path d="M3 14l13-7 13 7z" fill="#464d57" stroke="#1e2228" strokeWidth="1.2" />
          <path d="M11 23h10l-2-3h-6z" fill="#d1d5db" />
          <rect x="14.5" y="15" width="3" height="5" fill="#fbbf24" />
        </svg>
      );
  }
}

export function UnitArt({ type, className = 'h-7 w-7' }: { type: UnitType; className?: string }) {
  const isNaval = type === 'fishing_boat' || type === 'transport_ship' || type === 'attack_ship' || type === 'siege_ferry' || type === 'battleship';
  const isSiege = type === 'war_wagon' || type === 'ballista' || type === 'catapult' || type === 'trebuchet' || type === 'battering_ram' || type === 'balloon';
  const isRanged = type === 'archer' || type === 'longbowman' || type === 'crossbowman' || type === 'wizard';
  const isHorse = type === 'horse_basic' || type === 'horse_fast' || type === 'horse_strong';

  if (type === 'king') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <path d="M6 22L8 9l5 5 3-7 3 7 5-5 2 13z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
        <rect x="6" y="22" width="20" height="4" rx="1" fill="#d97706" stroke="#78350f" strokeWidth="1.2" />
      </svg>
    );
  }
  if (type === 'builder' || type === 'repairer') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <path d="M9 24l10-10" stroke="#92400e" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M16 7l9 9-4 4-9-9z" fill="#cbd5e1" stroke="#334155" strokeWidth="1.3" />
      </svg>
    );
  }
  if (type === 'medic') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <circle cx="16" cy="16" r="11" fill="#f8fafc" stroke="#991b1b" strokeWidth="1.5" />
        <path d="M16 9v14M9 16h14" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }
  if (isNaval) {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <path d="M4 21h24l-4 6H8z" fill="#8b5a2b" stroke="#331e0b" strokeWidth="1.3" />
        <path d="M16 5v16" stroke="#5c3a1a" strokeWidth="2" />
        <path d="M16 6l10 11H16z" fill="#f1e8d6" stroke="#786c58" strokeWidth="1.2" />
      </svg>
    );
  }
  if (isSiege) {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <rect x="6" y="14" width="20" height="8" rx="1.5" fill="#8f5d32" stroke="#2d1c0d" strokeWidth="1.3" />
        <circle cx="10" cy="24" r="4" fill="#5c3a1e" stroke="#241509" strokeWidth="1.3" />
        <circle cx="22" cy="24" r="4" fill="#5c3a1e" stroke="#241509" strokeWidth="1.3" />
        <path d="M12 14l12-8" stroke="#d4aa63" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (isRanged) {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <path d="M10 6c9 3 9 17 0 20" fill="none" stroke="#b47a3e" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M10 6v20" stroke="#e5e7eb" strokeWidth="1.2" />
        <path d="M7 16h18M21 12l4 4-4 4" fill="none" stroke={type === 'wizard' ? '#c084fc' : '#fde68a'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (isHorse) {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <path d="M8 25v-8l4-5 6-5 5 2-2 5 3 4v7h-4v-5h-6v5z" fill="#b48352" stroke="#3b2613" strokeWidth="1.3" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M8 24L22 10" stroke="#e2e8f0" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M18 8l6 6M9 19l4 4" stroke="#d4aa63" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M6 26l4-4" stroke="#78350f" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
