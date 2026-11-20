// Acoustic Studio Vector Avatar generator and preset helper

export const AVATAR_CHARACTERS = [
  { id: 'capybara', name: 'Capybara' },
  { id: 'cat', name: 'Studio Cat' },
  { id: 'panda', name: 'Panda' },
  { id: 'bear', name: 'Bear' },
  { id: 'bunny', name: 'Hare' },
  { id: 'spirit', name: 'Wisp' },
  { id: 'fox', name: 'Fox' }
];

export const AVATAR_COLORS = [
  { id: 'brass', name: 'Warm Brass', hex: '#d9a45b' },
  { id: 'terracotta', name: 'Terracotta', hex: '#c96f53' },
  { id: 'sage', name: 'Sage', hex: '#5cb88a' },
  { id: 'slate', name: 'Slate Blue', hex: '#6389b8' },
  { id: 'plum', name: 'Soft Plum', hex: '#9f78a8' },
  { id: 'cedar', name: 'Cedar', hex: '#c78d6b' }
];

export const AVATAR_EXPRESSIONS = [
  { id: 'happy', name: 'Warm' },
  { id: 'chill', name: 'Serene' },
  { id: 'starry', name: 'Bright' },
  { id: 'rocker', name: 'Playful' },
  { id: 'vibing', name: 'Listening' }
];

export const AVATAR_ACCESSORIES = [
  { id: 'headphones', name: 'Headphones' },
  { id: 'sunnies', name: 'Shades' },
  { id: 'crown', name: 'Laurel Crown' },
  { id: 'flower', name: 'Blossom' },
  { id: 'goggles', name: 'Visor' },
  { id: 'none', name: 'None' }
];

export const DEFAULT_AVATAR = {
  character: 'capybara',
  bgColor: '#d9a45b',
  expression: 'chill',
  accessory: 'headphones'
};

/**
 * Generates clean vector SVG markup for a user's studio avatar.
 */
export function getAvatarSvg(avatar = DEFAULT_AVATAR, size = 80) {
  const { character, bgColor, expression, accessory } = { ...DEFAULT_AVATAR, ...avatar };
  const safeHex = (bgColor || '#d9a45b').replace(/[^a-zA-Z0-9#]/g, '');
  const gradId = `studioGlow-${safeHex.replace('#', '')}`;

  return `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="${gradId}" cx="50%" cy="35%" r="65%">
          <stop offset="0%" stop-color="${safeHex}" stop-opacity="0.32"/>
          <stop offset="100%" stop-color="${safeHex}" stop-opacity="0.1"/>
        </radialGradient>
      </defs>

      <circle cx="50" cy="50" r="46" fill="#24201c" stroke="${safeHex}" stroke-width="2.5"/>
      <circle cx="50" cy="50" r="45" fill="url(#${gradId})"/>

      ${getCharacterFaceMarkup(character)}
      ${getExpressionMarkup(expression)}
      ${getAccessoryMarkup(accessory)}
    </svg>
  `;
}

function getCharacterFaceMarkup(character) {
  switch (character) {
    case 'capybara':
      return `
        <circle cx="28" cy="30" r="7" fill="#a87c5a"/>
        <circle cx="72" cy="30" r="7" fill="#a87c5a"/>
        <ellipse cx="50" cy="54" rx="29" ry="25" fill="#c79e79"/>
        <ellipse cx="50" cy="62" rx="17" ry="11" fill="#a87c5a"/>
        <ellipse cx="50" cy="58" rx="6" ry="3.5" fill="#4f3324"/>
      `;
    case 'cat':
      return `
        <polygon points="21,40 30,16 44,35" fill="#4a433d"/>
        <polygon points="79,40 70,16 56,35" fill="#4a433d"/>
        <polygon points="25,37 31,22 41,34" fill="#c96f53"/>
        <polygon points="75,37 69,22 59,34" fill="#c96f53"/>
        <ellipse cx="50" cy="56" rx="27" ry="23" fill="#35302b"/>
        <polygon points="50,60 45,56 55,56" fill="#c96f53"/>
      `;
    case 'panda':
      return `
        <circle cx="26" cy="26" r="9.5" fill="#2b2622"/>
        <circle cx="74" cy="26" r="9.5" fill="#2b2622"/>
        <ellipse cx="50" cy="55" rx="29" ry="25" fill="#f4efe6"/>
        <ellipse cx="36" cy="48" rx="7.5" ry="9.5" fill="#2b2622"/>
        <ellipse cx="64" cy="48" rx="7.5" ry="9.5" fill="#2b2622"/>
        <ellipse cx="50" cy="60" rx="5" ry="3" fill="#2b2622"/>
      `;
    case 'fox':
      return `
        <polygon points="19,45 28,14 44,38" fill="#c96f53"/>
        <polygon points="81,45 72,14 56,38" fill="#c96f53"/>
        <ellipse cx="50" cy="56" rx="27" ry="23" fill="#c96f53"/>
        <polygon points="27,56 50,77 73,56" fill="#f4efe6"/>
        <circle cx="50" cy="66" r="3.8" fill="#2b2622"/>
      `;
    case 'bunny':
      return `
        <ellipse cx="35" cy="21" rx="6.5" ry="18" fill="#e5dfd5"/>
        <ellipse cx="65" cy="21" rx="6.5" ry="18" fill="#e5dfd5"/>
        <ellipse cx="35" cy="21" rx="3.5" ry="12" fill="#d9a45b" opacity="0.5"/>
        <ellipse cx="65" cy="21" rx="3.5" ry="12" fill="#d9a45b" opacity="0.5"/>
        <circle cx="50" cy="56" r="24" fill="#f4efe6"/>
        <ellipse cx="50" cy="62" rx="4" ry="2.8" fill="#c96f53"/>
      `;
    case 'spirit':
      return `
        <path d="M50 20 Q74 35 69 65 Q60 84 50 84 Q40 84 31 65 Q26 35 50 20 Z" fill="#6389b8"/>
        <circle cx="40" cy="79" r="3.5" fill="#d9a45b" opacity="0.65"/>
        <circle cx="62" cy="77" r="2.5" fill="#5cb88a" opacity="0.65"/>
      `;
    default:
      return `
        <circle cx="27" cy="29" r="8.5" fill="#7c6d60"/>
        <circle cx="73" cy="29" r="8.5" fill="#7c6d60"/>
        <circle cx="50" cy="55" r="25" fill="#9c8b7b"/>
        <ellipse cx="50" cy="62" rx="12" ry="8" fill="#e5dfd5"/>
        <ellipse cx="50" cy="59" rx="5" ry="3" fill="#3a2f26"/>
      `;
  }
}

function getExpressionMarkup(expression) {
  switch (expression) {
    case 'starry':
      return `
        <polygon points="36,44 38,48 42,48 39,51 40,55 36,52 32,55 33,51 30,48 34,48" fill="#d9a45b"/>
        <polygon points="64,44 66,48 70,48 67,51 68,55 64,52 60,55 61,51 58,48 62,48" fill="#d9a45b"/>
        <path d="M40 64 Q50 73 60 64" fill="none" stroke="#f4efe6" stroke-width="2.5" stroke-linecap="round"/>
      `;
    case 'chill':
      return `
        <path d="M31 48 Q36 44 41 48" fill="none" stroke="#f4efe6" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M59 48 Q64 44 69 48" fill="none" stroke="#f4efe6" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M42 63 Q50 67 58 63" fill="none" stroke="#f4efe6" stroke-width="2.4" stroke-linecap="round"/>
      `;
    case 'rocker':
      return `
        <path d="M31 46 L41 50 L31 54" fill="none" stroke="#f4efe6" stroke-width="2.8" stroke-linecap="round"/>
        <circle cx="64" cy="48" r="4" fill="#f4efe6"/>
        <path d="M42 62 Q50 72 58 62 Z" fill="#c96f53"/>
      `;
    case 'vibing':
      return `
        <path d="M31 50 Q36 54 41 50" fill="none" stroke="#f4efe6" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M59 50 Q64 54 69 50" fill="none" stroke="#f4efe6" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="50" cy="65" r="4.2" fill="#c96f53"/>
      `;
    default:
      return `
        <circle cx="36" cy="48" r="4" fill="#f4efe6"/>
        <circle cx="64" cy="48" r="4" fill="#f4efe6"/>
        <path d="M39 62 Q50 70 61 62" fill="none" stroke="#f4efe6" stroke-width="2.6" stroke-linecap="round"/>
      `;
  }
}

function getAccessoryMarkup(accessory) {
  switch (accessory) {
    case 'headphones':
      return `
        <path d="M20 50 A31 31 0 0 1 80 50" fill="none" stroke="#d9a45b" stroke-width="4" stroke-linecap="round"/>
        <rect x="13" y="42" width="11" height="21" rx="5" fill="#2b2622" stroke="#d9a45b" stroke-width="1.5"/>
        <rect x="76" y="42" width="11" height="21" rx="5" fill="#2b2622" stroke="#d9a45b" stroke-width="1.5"/>
      `;
    case 'sunnies':
      return `
        <rect x="24" y="42" width="22" height="13" rx="4" fill="#1c1916" stroke="#d9a45b" stroke-width="1.8"/>
        <rect x="54" y="42" width="22" height="13" rx="4" fill="#1c1916" stroke="#d9a45b" stroke-width="1.8"/>
        <line x1="46" y1="46" x2="54" y2="46" stroke="#d9a45b" stroke-width="2"/>
      `;
    case 'crown':
      return `
        <polygon points="31,28 36,14 45,22 50,10 55,22 64,14 69,28" fill="#d9a45b" stroke="#f4efe6" stroke-width="1.2"/>
      `;
    case 'flower':
      return `
        <circle cx="74" cy="28" r="4.5" fill="#c96f53"/>
        <circle cx="79" cy="33" r="4.5" fill="#c96f53"/>
        <circle cx="74" cy="38" r="4.5" fill="#c96f53"/>
        <circle cx="69" cy="33" r="4.5" fill="#c96f53"/>
        <circle cx="74" cy="33" r="3.5" fill="#d9a45b"/>
      `;
    case 'goggles':
      return `
        <rect x="23" y="42" width="54" height="13" rx="5" fill="rgba(99,137,184,0.82)" stroke="#f4efe6" stroke-width="1.5"/>
      `;
    default:
      return '';
  }
}
