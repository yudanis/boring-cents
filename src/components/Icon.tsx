import React, {useId} from 'react';
import type {IconName} from '../schema';

type IconProps = {
  name: IconName;
  size?: number;
  style?: React.CSSProperties;
};

/**
 * Glossy, metallic SVG icon set drawn on a 120×120 grid.
 * Each icon pulls its gradients from a per-instance <defs> block so
 * several icons can be rendered on the same frame without id clashes.
 */
export const Icon: React.FC<IconProps> = ({name, size = 360, style}) => {
  const rawId = useId();
  const g = `ic${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const u = (key: string) => `url(#${g}-${key})`;

  const defs = (
    <defs>
      <linearGradient id={`${g}-silver`} x1="0.15" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="22%" stopColor="#eef1f4" />
        <stop offset="48%" stopColor="#b9c0c9" />
        <stop offset="74%" stopColor="#7f8792" />
        <stop offset="100%" stopColor="#4b525b" />
      </linearGradient>
      <linearGradient id={`${g}-silverDark`} x1="0" y1="0" x2="0.6" y2="1">
        <stop offset="0%" stopColor="#c3c9d1" />
        <stop offset="50%" stopColor="#7d8590" />
        <stop offset="100%" stopColor="#414851" />
      </linearGradient>
      <linearGradient id={`${g}-green`} x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0%" stopColor="#c9f9da" />
        <stop offset="45%" stopColor="#72e6a4" />
        <stop offset="100%" stopColor="#2b9e66" />
      </linearGradient>
      <linearGradient id={`${g}-gold`} x1="0" y1="0" x2="0.5" y2="1">
        <stop offset="0%" stopColor="#ffe9ad" />
        <stop offset="45%" stopColor="#ffc857" />
        <stop offset="100%" stopColor="#d5962c" />
      </linearGradient>
      <linearGradient id={`${g}-red`} x1="0" y1="0" x2="0.5" y2="1">
        <stop offset="0%" stopColor="#ffa6b6" />
        <stop offset="45%" stopColor="#ff5e79" />
        <stop offset="100%" stopColor="#c53250" />
      </linearGradient>
      <linearGradient id={`${g}-blue`} x1="0" y1="0" x2="0.5" y2="1">
        <stop offset="0%" stopColor="#b6e2ff" />
        <stop offset="45%" stopColor="#69b7ff" />
        <stop offset="100%" stopColor="#2f7fc9" />
      </linearGradient>
      <linearGradient id={`${g}-flame`} x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0%" stopColor="#ffd36b" />
        <stop offset="50%" stopColor="#ff8a3c" />
        <stop offset="100%" stopColor="#ff4d4d" />
      </linearGradient>
    </defs>
  );

  const body = (() => {
    switch (name) {
      case 'bus':
        return (
          <>
            <rect x="20" y="25" width="80" height="9" rx="4.5" fill={u('silverDark')} />
            <rect x="10" y="33" width="100" height="55" rx="16" fill={u('silver')} />
            <rect x="19" y="42" width="14" height="18" rx="3" fill="#13171c" opacity=".88" />
            <rect x="36" y="42" width="14" height="18" rx="3" fill="#13171c" opacity=".88" />
            <rect x="53" y="42" width="14" height="18" rx="3" fill="#13171c" opacity=".88" />
            <rect x="70" y="42" width="14" height="18" rx="3" fill="#13171c" opacity=".88" />
            <rect x="89" y="42" width="13" height="34" rx="3" fill="#13171c" opacity=".88" />
            <circle cx="95.5" cy="81" r="3.6" fill="#ffd76a" />
            <rect x="16" y="67" width="68" height="4" rx="2" fill="rgba(255,255,255,.35)" />
            <circle cx="34" cy="90" r="9.5" fill="#e9edf1" stroke="#343a42" strokeWidth="4" />
            <circle cx="86" cy="90" r="9.5" fill="#e9edf1" stroke="#343a42" strokeWidth="4" />
            <circle cx="34" cy="90" r="3" fill="#343a42" />
            <circle cx="86" cy="90" r="3" fill="#343a42" />
          </>
        );
      case 'cup':
        return (
          <>
            <path d="M36 46 C36 28 46 19 60 19 C74 19 84 28 84 46 Z" fill={u('green')} />
            <path d="M82 46 q1 9 -5 9 q-4 0 -3 -7 Z" fill={u('green')} />
            <path d="M29 48 L91 48 L84 98 Q60 107 36 98 Z" fill={u('silver')} />
            <rect x="25" y="42" width="70" height="9" rx="4.5" fill="#dfe4e9" />
            <rect x="39" y="62" width="42" height="19" rx="4" fill="#15191d" />
            <text
              x="60"
              y="75.5"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="800"
              fill="#eef2f5"
              fontFamily="Arial, Helvetica, sans-serif"
              letterSpacing=".6"
            >
              SLIME
            </text>
            <rect x="36" y="57" width="5" height="38" rx="2.5" fill="rgba(255,255,255,.35)" />
          </>
        );
      case 'bike':
        return (
          <>
            <circle cx="28" cy="82" r="20" fill="none" stroke={u('silver')} strokeWidth="6" />
            <circle cx="92" cy="82" r="20" fill="none" stroke={u('silver')} strokeWidth="6" />
            <circle cx="28" cy="82" r="4" fill={u('silver')} />
            <circle cx="92" cy="82" r="4" fill={u('silver')} />
            <path
              d="M28 82 L48 50 L74 50 L92 82 M48 50 L62 82 L74 50 M62 82 L28 82"
              fill="none"
              stroke={u('green')}
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x="42" y="42" width="24" height="7" rx="3.5" fill={u('silver')} />
            <path
              d="M74 50 L82 39 L94 39"
              fill="none"
              stroke={u('silver')}
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="62" cy="82" r="5" fill={u('silver')} />
          </>
        );
      case 'bank':
        return (
          <>
            <path d="M60 14 L106 46 H14 Z" fill={u('silver')} />
            <circle cx="60" cy="35" r="5" fill={u('green')} />
            <rect x="23" y="50" width="10" height="42" rx="3" fill={u('silver')} />
            <rect x="39.5" y="50" width="10" height="42" rx="3" fill={u('silver')} />
            <rect x="70.5" y="50" width="10" height="42" rx="3" fill={u('silver')} />
            <rect x="87" y="50" width="10" height="42" rx="3" fill={u('silver')} />
            <path d="M60 50 L69 50 L69 92 L51 92 L51 62 Q51 50 60 50 Z" fill="#12161a" />
            <rect x="12" y="92" width="96" height="9" rx="3" fill={u('silverDark')} />
            <rect x="8" y="102" width="104" height="9" rx="3" fill={u('silver')} />
          </>
        );
      case 'car':
        return (
          <>
            <path
              d="M12 76 L20 56 Q23 48 32 48 H72 Q80 48 88 58 L102 64 Q110 67 110 76 V80 Q110 85 104 85 H16 Q10 85 10 79 Z"
              fill={u('silver')}
            />
            <path d="M32 54 H50 V66 H24 Z" fill="#13171c" opacity=".88" />
            <path d="M56 54 H71 Q78 54 84 63 L87 66 H56 Z" fill="#13171c" opacity=".88" />
            <circle cx="106" cy="73" r="3.5" fill="#ffd76a" />
            <circle cx="32" cy="86" r="10" fill="#e9edf1" stroke="#343a42" strokeWidth="4" />
            <circle cx="88" cy="86" r="10" fill="#e9edf1" stroke="#343a42" strokeWidth="4" />
            <circle cx="32" cy="86" r="3" fill="#343a42" />
            <circle cx="88" cy="86" r="3" fill="#343a42" />
          </>
        );
      case 'shirt':
        return (
          <>
            <path
              d="M42 20 L22 32 L12 52 L28 62 L38 50 V96 Q60 103 82 96 V50 L92 62 L108 52 L98 32 L78 20 Q72 32 60 32 Q48 32 42 20 Z"
              fill={u('silver')}
            />
            <path
              d="M44 22 Q60 40 76 22"
              fill="none"
              stroke="#3a4048"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </>
        );
      case 'jar':
        return (
          <>
            <rect x="24" y="16" width="72" height="14" rx="6" fill={u('silver')} />
            <rect
              x="28"
              y="30"
              width="64"
              height="78"
              rx="16"
              fill="rgba(255,255,255,.12)"
              stroke={u('silver')}
              strokeWidth="4"
            />
            <circle cx="47" cy="90" r="11" fill={u('gold')} stroke="#9c6c1c" strokeWidth="2.5" />
            <circle cx="70" cy="88" r="11" fill={u('gold')} stroke="#9c6c1c" strokeWidth="2.5" />
            <circle cx="58" cy="74" r="11" fill={u('gold')} stroke="#9c6c1c" strokeWidth="2.5" />
            <rect x="35" y="38" width="5" height="34" rx="2.5" fill="rgba(255,255,255,.35)" />
          </>
        );
      case 'house':
        return (
          <>
            <rect x="80" y="26" width="10" height="22" rx="2" fill={u('silverDark')} />
            <path d="M12 58 L60 18 L106 34 V58 H96 V102 H24 V58 Z" fill={u('silver')} />
            <rect x="48" y="72" width="24" height="30" rx="4" fill="#13171c" />
            <circle cx="35" cy="72" r="6" fill={u('green')} />
          </>
        );
      case 'gamepad':
        return (
          <>
            <path
              d="M32 42 H88 Q110 42 110 66 Q110 92 92 92 Q80 92 74 80 H46 Q40 92 28 92 Q10 92 10 66 Q10 42 32 42 Z"
              fill={u('silver')}
            />
            <rect x="28" y="60" width="24" height="7" rx="2.5" fill="#1b2026" />
            <rect x="36.5" y="51.5" width="7" height="24" rx="2.5" fill="#1b2026" />
            <circle cx="84" cy="56" r="5.5" fill={u('green')} />
            <circle cx="95" cy="67" r="5.5" fill={u('red')} />
            <circle cx="73" cy="67" r="5.5" fill={u('blue')} />
            <circle cx="84" cy="78" r="5.5" fill={u('gold')} />
          </>
        );
      case 'clock':
        return (
          <>
            <circle cx="26" cy="24" r="10" fill={u('silver')} />
            <circle cx="94" cy="24" r="10" fill={u('silver')} />
            <circle cx="60" cy="64" r="42" fill={u('silver')} />
            <circle cx="60" cy="64" r="33" fill="#151a1f" />
            <path d="M60 64 V42" stroke="#f5f6f4" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M60 64 L80 72" stroke={u('green')} strokeWidth="5.5" strokeLinecap="round" />
            <circle cx="60" cy="64" r="4.5" fill="#f5f6f4" />
            <rect x="46" y="104" width="10" height="8" rx="3" fill={u('silverDark')} />
            <rect x="64" y="104" width="10" height="8" rx="3" fill={u('silverDark')} />
          </>
        );
      case 'wallet':
        return (
          <>
            <rect
              x="28"
              y="26"
              width="62"
              height="18"
              rx="4"
              fill={u('green')}
              transform="rotate(-6 59 35)"
            />
            <rect x="12" y="38" width="96" height="58" rx="14" fill={u('silver')} />
            <path d="M12 52 Q12 38 26 38 H94 Q106 38 106 50 V54 H12 Z" fill={u('silverDark')} />
            <rect x="74" y="58" width="38" height="22" rx="9" fill="#1b2026" />
            <circle cx="96" cy="69" r="4.5" fill={u('green')} />
          </>
        );
      case 'cap':
        return (
          <>
            <path d="M60 22 L114 48 L60 74 L6 48 Z" fill={u('silver')} />
            <path d="M32 61 V82 Q60 98 88 82 V61 L60 74 Z" fill="#3a4048" />
            <path
              d="M60 48 Q64 58 92 68"
              fill="none"
              stroke={u('gold')}
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="93" cy="69" r="6" fill={u('gold')} />
          </>
        );
      case 'trophy':
        return (
          <>
            <path d="M38 26 H22 Q20 50 40 56" fill="none" stroke={u('silver')} strokeWidth="6" strokeLinecap="round" />
            <path d="M82 26 H98 Q100 50 80 56" fill="none" stroke={u('silver')} strokeWidth="6" strokeLinecap="round" />
            <path d="M38 20 H82 V46 Q82 70 60 75 Q38 70 38 46 Z" fill={u('silver')} />
            <rect x="54" y="74" width="12" height="16" fill={u('silverDark')} />
            <rect x="38" y="89" width="44" height="10" rx="4" fill={u('silver')} />
            <rect x="30" y="100" width="60" height="9" rx="4" fill={u('silverDark')} />
            <path d="M60 32 L64 42 L75 43 L67 50 L69 61 L60 55 L51 61 L53 50 L45 43 L56 42 Z" fill="#1b2026" />
          </>
        );
      case 'heart':
        return (
          <>
            <path
              d="M60 102 C30 82 12 62 12 44 C12 28 24 16 39 16 C49 16 57 22 60 31 C63 22 71 16 81 16 C96 16 108 28 108 44 C108 62 90 82 60 102 Z"
              fill={u('red')}
            />
            <path
              d="M30 38 Q30 26 42 24"
              fill="none"
              stroke="rgba(255,255,255,.6)"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </>
        );
      case 'coin':
        return (
          <>
            <circle cx="60" cy="60" r="46" fill={u('gold')} stroke="#a87520" strokeWidth="4" />
            <circle cx="60" cy="60" r="35" fill="none" stroke="#a87520" strokeWidth="3" opacity=".6" />
            <text
              x="60"
              y="75"
              textAnchor="middle"
              fontSize="46"
              fontWeight="800"
              fill="#6f4a12"
              fontFamily="Arial, Helvetica, sans-serif"
            >
              $
            </text>
          </>
        );
      case 'user':
        return (
          <>
            <circle cx="60" cy="40" r="23" fill={u('silver')} />
            <path d="M18 104 Q20 68 60 68 Q100 68 102 104 Z" fill={u('silver')} />
          </>
        );
      case 'phone':
        return (
          <>
            <rect x="31" y="10" width="58" height="100" rx="14" fill={u('silver')} />
            <rect x="37" y="20" width="46" height="74" rx="6" fill="#12161a" />
            <rect x="52" y="14" width="16" height="4" rx="2" fill="#2a2f36" />
            <rect x="44" y="72" width="7" height="14" rx="2" fill={u('green')} />
            <rect x="54" y="62" width="7" height="24" rx="2" fill={u('green')} />
            <rect x="64" y="54" width="7" height="32" rx="2" fill={u('green')} />
            <rect x="50" y="98" width="20" height="4" rx="2" fill="#3a4048" />
          </>
        );
      case 'gift':
        return (
          <>
            <path
              d="M60 38 C48 20 32 24 36 36 C38 42 52 40 60 38 Z M60 38 C72 20 88 24 84 36 C82 42 68 40 60 38 Z"
              fill="none"
              stroke={u('green')}
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <rect x="22" y="50" width="76" height="50" rx="8" fill={u('silver')} />
            <rect x="15" y="38" width="90" height="18" rx="6" fill={u('silverDark')} />
            <rect x="54" y="38" width="12" height="62" fill={u('green')} />
          </>
        );
      case 'sparkles':
        return (
          <>
            <path d="M58 10 L67 45 L102 54 L67 63 L58 98 L49 63 L14 54 L49 45 Z" fill={u('silver')} />
            <path d="M92 20 L96 32 L108 36 L96 40 L92 52 L88 40 L76 36 L88 32 Z" fill={u('green')} />
            <circle cx="28" cy="92" r="5" fill={u('gold')} />
          </>
        );
      case 'chart':
        return (
          <>
            <rect x="18" y="68" width="18" height="36" rx="5" fill={u('silver')} />
            <rect x="44" y="52" width="18" height="52" rx="5" fill={u('silver')} />
            <rect x="70" y="34" width="18" height="70" rx="5" fill={u('green')} />
            <rect x="12" y="106" width="94" height="6" rx="3" fill={u('silverDark')} />
          </>
        );
      case 'book':
        return (
          <>
            <rect x="22" y="18" width="76" height="88" rx="12" fill={u('silver')} />
            <rect x="22" y="18" width="16" height="88" rx="8" fill={u('silverDark')} />
            <rect x="48" y="36" width="36" height="6" rx="3" fill="#2a3038" opacity=".5" />
            <rect x="48" y="50" width="28" height="6" rx="3" fill="#2a3038" opacity=".5" />
            <rect x="48" y="64" width="32" height="6" rx="3" fill="#2a3038" opacity=".5" />
            <rect x="78" y="18" width="12" height="34" rx="3" fill={u('green')} />
          </>
        );
      case 'target':
        return (
          <>
            <circle cx="60" cy="60" r="46" fill="none" stroke={u('silver')} strokeWidth="9" />
            <circle cx="60" cy="60" r="29" fill="none" stroke={u('silverDark')} strokeWidth="8" />
            <circle cx="60" cy="60" r="13" fill={u('red')} />
            <path d="M60 60 L98 22" stroke={u('green')} strokeWidth="6" strokeLinecap="round" />
            <path
              d="M84 22 H98 V36"
              fill="none"
              stroke={u('green')}
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      case 'shield':
        return (
          <>
            <path d="M60 10 L102 25 V55 Q102 86 60 108 Q18 86 18 55 V25 Z" fill={u('silver')} />
            <path
              d="M40 60 L54 74 L82 46"
              fill="none"
              stroke="#1f8f5c"
              strokeWidth="9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      case 'flame':
        return (
          <>
            <path
              d="M60 10 C68 32 94 42 94 72 C94 93 79 108 60 108 C41 108 26 93 26 72 C26 56 36 46 43 33 C47 43 52 46 52 46 C50 33 54 21 60 10 Z"
              fill={u('flame')}
            />
            <path
              d="M60 58 C65 68 76 74 76 86 C76 96 69 102 60 102 C51 102 44 96 44 86 C44 78 52 74 60 58 Z"
              fill="#ffe9a8"
              opacity=".9"
            />
          </>
        );
      default:
        return <circle cx="60" cy="60" r="40" fill={u('silver')} />;
    }
  })();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      style={{
        display: 'block',
        overflow: 'visible',
        filter: 'drop-shadow(0 18px 28px rgba(0,0,0,0.55)) drop-shadow(0 2px 0 rgba(255,255,255,0.08))',
        ...style,
      }}
    >
      {defs}
      {body}
    </svg>
  );
};
