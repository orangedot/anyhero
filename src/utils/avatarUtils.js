// Cartoon SVG Avatar generator and preset helper

export const AVATAR_CHARACTERS = [
  { id: 'capybara', name: 'Capybara Chill 🌴', emoji: '🦫' },
  { id: 'cat', name: 'Synth Cat 🐱', emoji: '🐱' },
  { id: 'panda', name: 'Cyber Panda 🐼', emoji: '🐼' },
  { id: 'bear', name: 'Lofi Bear 🐻', emoji: '🐻' },
  { id: 'bunny', name: 'Star Bunny 🐰', emoji: '🐰' },
  { id: 'spirit', name: 'Kalimba Spirit ✨', emoji: '👻' },
  { id: 'fox', name: 'Neon Fox 🦊', emoji: '🦊' }
];

export const AVATAR_COLORS = [
  { id: 'pink', name: 'Hot Pink', hex: '#ff007f' },
  { id: 'cyan', name: 'Neon Cyan', hex: '#00ffcc' },
  { id: 'amber', name: 'Sunset Gold', hex: '#ffa502' },
  { id: 'blue', name: 'Cyber Blue', hex: '#54a0ff' },
  { id: 'green', name: 'Mint Green', hex: '#2ed573' },
  { id: 'purple', name: 'Synth Violet', hex: '#e056fd' }
];

export const AVATAR_EXPRESSIONS = [
  { id: 'happy', name: 'Happy 😊' },
  { id: 'chill', name: 'Chill 😎' },
  { id: 'starry', name: 'Starry Eyes 🤩' },
  { id: 'rocker', name: 'Rocker 🤘' },
  { id: 'vibing', name: 'Vibing 🎧' }
];

export const AVATAR_ACCESSORIES = [
  { id: 'headphones', name: 'Headphones 🎧' },
  { id: 'sunnies', name: 'Sunglasses 🕶️' },
  { id: 'crown', name: 'Golden Crown 👑' },
  { id: 'flower', name: 'Tropical Flower 🌺' },
  { id: 'goggles', name: 'Cyber Goggles 🥽' },
  { id: 'none', name: 'None ❌' }
];

export const DEFAULT_AVATAR = {
  character: 'capybara',
  bgColor: '#ff007f',
  expression: 'chill',
  accessory: 'headphones'
};

// Generate inline SVG markup for a customized avatar
export function getAvatarSvg(avatar = DEFAULT_AVATAR, size = 80) {
  const { character, bgColor, expression, accessory } = { ...DEFAULT_AVATAR, ...avatar };
  
  // Base SVG markup
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="bgGlow-${bgColor.replace('#','')}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${bgColor}" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="${bgColor}" stop-opacity="0.3"/>
        </radialGradient>
      </defs>

      <!-- Background Circle -->
      <circle cx="50" cy="50" r="46" fill="url(#bgGlow-${bgColor.replace('#','')})" stroke="${bgColor}" stroke-width="2.5"/>
      <circle cx="50" cy="50" r="44" fill="rgba(11, 9, 20, 0.65)"/>

      <!-- Character Face Base -->
      ${getCharacterFaceMarkup(character)}

      <!-- Expression Eyes & Mouth -->
      ${getExpressionMarkup(expression)}

      <!-- Accessory Layer -->
      ${getAccessoryMarkup(accessory)}
    </svg>
  `;
}

function getCharacterFaceMarkup(character) {
  switch (character) {
    case 'capybara':
      return `
        <!-- Capybara Ears & Snout -->
        <circle cx="28" cy="30" r="7" fill="#b07d5b"/>
        <circle cx="72" cy="30" r="7" fill="#b07d5b"/>
        <ellipse cx="50" cy="54" rx="30" ry="26" fill="#cda077"/>
        <ellipse cx="50" cy="62" rx="18" ry="12" fill="#b07d5b"/>
        <ellipse cx="50" cy="58" rx="7" ry="4" fill="#5c3826"/>
      `;
    case 'cat':
      return `
        <!-- Cat Ears & Face -->
        <polygon points="20,40 30,15 45,35" fill="#e056fd"/>
        <polygon points="80,40 70,15 55,35" fill="#e056fd"/>
        <polygon points="24,37 31,20 42,34" fill="#ff79e7"/>
        <polygon points="76,37 69,20 58,34" fill="#ff79e7"/>
        <ellipse cx="50" cy="56" rx="28" ry="24" fill="#1e1838"/>
        <polygon points="50,60 45,56 55,56" fill="#ff007f"/>
      `;
    case 'panda':
      return `
        <!-- Panda Ears & Face -->
        <circle cx="25" cy="25" r="10" fill="#1b1b2f"/>
        <circle cx="75" cy="25" r="10" fill="#1b1b2f"/>
        <ellipse cx="50" cy="55" rx="30" ry="26" fill="#ffffff"/>
        <ellipse cx="36" cy="48" rx="8" ry="10" fill="#1b1b2f"/>
        <ellipse cx="64" cy="48" rx="8" ry="10" fill="#1b1b2f"/>
        <ellipse cx="50" cy="60" rx="5" ry="3" fill="#1b1b2f"/>
      `;
    case 'fox':
      return `
        <!-- Fox Ears & Face -->
        <polygon points="18,45 28,12 44,38" fill="#ffa502"/>
        <polygon points="82,45 72,12 56,38" fill="#ffa502"/>
        <ellipse cx="50" cy="56" rx="28" ry="24" fill="#ffa502"/>
        <polygon points="26,56 50,78 74,56" fill="#ffffff"/>
        <circle cx="50" cy="67" r="4" fill="#2d3436"/>
      `;
    case 'bunny':
      return `
        <!-- Bunny Ears & Face -->
        <ellipse cx="34" cy="20" rx="7" ry="20" fill="#00ffcc"/>
        <ellipse cx="66" cy="20" rx="7" ry="20" fill="#00ffcc"/>
        <ellipse cx="34" cy="20" rx="4" ry="14" fill="#ffffff"/>
        <ellipse cx="66" cy="20" rx="4" ry="14" fill="#ffffff"/>
        <circle cx="50" cy="56" r="24" fill="#ffffff"/>
        <ellipse cx="50" cy="62" rx="4" ry="3" fill="#ff79e7"/>
      `;
    case 'spirit':
      return `
        <!-- Kalimba Spirit Wisp -->
        <path d="M50 20 Q75 35 70 65 Q60 85 50 85 Q40 85 30 65 Q25 35 50 20 Z" fill="#54a0ff"/>
        <circle cx="40" cy="80" r="4" fill="#00ffcc" opacity="0.6"/>
        <circle cx="62" cy="78" r="3" fill="#ff007f" opacity="0.6"/>
      `;
    default: // Bear
      return `
        <!-- Bear Ears & Face -->
        <circle cx="26" cy="28" r="9" fill="#7f8c8d"/>
        <circle cx="74" cy="28" r="9" fill="#7f8c8d"/>
        <circle cx="50" cy="55" r="26" fill="#bdc3c7"/>
        <ellipse cx="50" cy="62" rx="12" ry="8" fill="#ffffff"/>
        <ellipse cx="50" cy="59" rx="5" ry="3" fill="#2c3e50"/>
      `;
  }
}

function getExpressionMarkup(expression) {
  switch (expression) {
    case 'starry':
      return `
        <!-- Star Eyes -->
        <polygon points="36,44 38,48 42,48 39,51 40,55 36,52 32,55 33,51 30,48 34,48" fill="#ffa502"/>
        <polygon points="64,44 66,48 70,48 67,51 68,55 64,52 60,55 61,51 58,48 62,48" fill="#ffa502"/>
        <!-- Big Smile -->
        <path d="M40 64 Q50 74 60 64" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
      `;
    case 'chill':
      return `
        <!-- Calm Eyes -->
        <path d="M30 48 Q36 44 42 48" fill="none" stroke="#00ffcc" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M58 48 Q64 44 70 48" fill="none" stroke="#00ffcc" stroke-width="3.5" stroke-linecap="round"/>
        <!-- Soft Smile -->
        <path d="M42 63 Q50 68 58 63" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
      `;
    case 'rocker':
      return `
        <!-- Wink & Tongue -->
        <path d="M30 46 L42 50 L30 54" fill="none" stroke="#ff007f" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="64" cy="48" r="4.5" fill="#ff007f"/>
        <path d="M42 62 Q50 74 58 62 Z" fill="#ff007f"/>
      `;
    case 'vibing':
      return `
        <!-- Closed Happy Eyes -->
        <path d="M30 50 Q36 54 42 50" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
        <path d="M58 50 Q64 54 70 50" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
        <!-- Open O Mouth -->
        <circle cx="50" cy="65" r="5" fill="#ff007f"/>
      `;
    default: // Happy
      return `
        <!-- Classic Eyes -->
        <circle cx="36" cy="48" r="4.5" fill="#ffffff"/>
        <circle cx="64" cy="48" r="4.5" fill="#ffffff"/>
        <!-- Smile -->
        <path d="M38 62 Q50 72 62 62" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
      `;
  }
}

function getAccessoryMarkup(accessory) {
  switch (accessory) {
    case 'headphones':
      return `
        <!-- Neon Headphones -->
        <path d="M20 50 A32 32 0 0 1 80 50" fill="none" stroke="#ff007f" stroke-width="5" stroke-linecap="round"/>
        <rect x="12" y="42" width="12" height="22" rx="5" fill="#ff007f" stroke="#ffffff" stroke-width="1.5"/>
        <rect x="76" y="42" width="12" height="22" rx="5" fill="#ff007f" stroke="#ffffff" stroke-width="1.5"/>
      `;
    case 'sunnies':
      return `
        <!-- Retro Sunglasses -->
        <polygon points="24,42 48,42 44,56 28,56" fill="#000000" stroke="#00ffcc" stroke-width="2"/>
        <polygon points="52,42 76,42 72,56 56,56" fill="#000000" stroke="#00ffcc" stroke-width="2"/>
        <line x1="48" y1="44" x2="52" y2="44" stroke="#00ffcc" stroke-width="2.5"/>
      `;
    case 'crown':
      return `
        <!-- Golden Crown -->
        <polygon points="30,28 35,12 45,22 50,8 55,22 65,12 70,28" fill="#ffa502" stroke="#ffffff" stroke-width="1.5"/>
        <circle cx="35" cy="12" r="2" fill="#ff007f"/>
        <circle cx="50" cy="8" r="2.5" fill="#00ffcc"/>
        <circle cx="65" cy="12" r="2" fill="#ff007f"/>
      `;
    case 'flower':
      return `
        <!-- Tropical Flower on Ear -->
        <circle cx="74" cy="28" r="5" fill="#ff007f"/>
        <circle cx="80" cy="34" r="5" fill="#ff007f"/>
        <circle cx="74" cy="40" r="5" fill="#ff007f"/>
        <circle cx="68" cy="34" r="5" fill="#ff007f"/>
        <circle cx="74" cy="34" r="4" fill="#ffa502"/>
      `;
    case 'goggles':
      return `
        <!-- Cyber Visor -->
        <rect x="22" y="42" width="56" height="14" rx="4" fill="rgba(0,255,204,0.85)" stroke="#ffffff" stroke-width="1.5"/>
        <line x1="26" y1="46" x2="74" y2="46" stroke="#ffffff" stroke-width="1.5" opacity="0.6"/>
      `;
    default:
      return '';
  }
}
