// Original vector art for Emberdeep, drawn as inline SVG from code:
// the lantern-bearer, every enemy, and the deep itself. No image files,
// no borrowed assets — silhouettes, glows and gradients only.

function glowDefs(id, hue) {
  return `<defs>
    <radialGradient id="g${id}" cx="50%" cy="42%" r="65%">
      <stop offset="0%" stop-color="hsl(${hue} 85% 62%)" stop-opacity="0.95"/>
      <stop offset="55%" stop-color="hsl(${hue} 70% 38%)" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="hsl(${hue} 65% 16%)" stop-opacity="0.9"/>
    </radialGradient>
    <radialGradient id="h${id}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="hsl(${hue} 95% 70%)" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="hsl(${hue} 95% 70%)" stop-opacity="0"/>
    </radialGradient>
  </defs>`;
}

const eye = (x, y, r = 4, color = '#ffe9a8') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/><circle cx="${x}" cy="${y}" r="${r * 2.1}" fill="${color}" opacity="0.25"/>`;

// One silhouette per enemy id, drawn in a 200x200 box.
const SHAPES = {
  ashMoth: (f) => `
    <ellipse cx="52" cy="88" rx="48" ry="30" fill="${f}" opacity="0.75" transform="rotate(-24 52 88)"/>
    <ellipse cx="148" cy="88" rx="48" ry="30" fill="${f}" opacity="0.75" transform="rotate(24 148 88)"/>
    <ellipse cx="62" cy="130" rx="34" ry="20" fill="${f}" opacity="0.55" transform="rotate(20 62 130)"/>
    <ellipse cx="138" cy="130" rx="34" ry="20" fill="${f}" opacity="0.55" transform="rotate(-20 138 130)"/>
    <ellipse cx="100" cy="112" rx="20" ry="42" fill="${f}"/>
    <path d="M92 74 Q70 40 48 34 M108 74 Q130 40 152 34" stroke="${f}" stroke-width="5" fill="none" stroke-linecap="round"/>
    ${eye(91, 92)}${eye(109, 92)}`,
  cinderImp: (f) => `
    <path d="M100 34 L128 78 L150 66 L138 104 L146 150 L116 132 L100 158 L84 132 L54 150 L62 104 L50 66 L72 78 Z" fill="${f}"/>
    <path d="M66 58 L44 30 L78 44 M134 58 L156 30 L122 44" fill="${f}"/>
    ${eye(84, 96, 5)}${eye(116, 96, 5)}
    <path d="M80 122 Q100 138 120 122" stroke="#1a0d08" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  hollowBeetle: (f) => `
    <path d="M100 40 Q158 52 162 112 Q164 162 100 168 Q36 162 38 112 Q42 52 100 40Z" fill="${f}"/>
    <path d="M100 44 L100 164 M58 66 Q100 84 142 66 M50 112 Q100 128 150 112" stroke="#0c1410" stroke-width="5" fill="none" opacity="0.55"/>
    <path d="M100 40 Q92 14 70 10 M100 40 Q108 14 130 10" stroke="${f}" stroke-width="7" fill="none" stroke-linecap="round"/>
    ${eye(80, 92)}${eye(120, 92)}`,
  drownedWraith: (f) => `
    <path d="M100 26 Q146 30 148 88 L142 170 L124 146 L106 172 L90 146 L72 170 L58 142 L52 88 Q54 30 100 26Z" fill="${f}" opacity="0.92"/>
    <ellipse cx="100" cy="82" rx="30" ry="36" fill="#08131f" opacity="0.75"/>
    ${eye(88, 78, 5, '#a8e6ff')}${eye(112, 78, 5, '#a8e6ff')}
    <ellipse cx="100" cy="106" rx="8" ry="13" fill="#08131f"/>`,
  thornCultist: (f) => `
    <path d="M100 24 L136 66 L128 168 L72 168 L64 66 Z" fill="${f}"/>
    <path d="M100 24 L118 60 L82 60Z" fill="#140a20" opacity="0.7"/>
    <path d="M64 84 L30 128 M136 84 L170 128" stroke="${f}" stroke-width="13" stroke-linecap="round"/>
    <path d="M30 128 l-8 22 M170 128 l8 22" stroke="#d8c9ff" stroke-width="5" stroke-linecap="round"/>
    ${eye(90, 56, 4, '#e3b3ff')}${eye(110, 56, 4, '#e3b3ff')}
    <path d="M100 96 l10 20 l-10 20 l-10 -20Z" fill="#e3b3ff" opacity="0.8"/>`,
  glassSerpent: (f) => `
    <path d="M34 158 Q34 104 84 104 Q138 104 134 66 Q132 36 162 30" stroke="${f}" stroke-width="26" fill="none" stroke-linecap="round" opacity="0.9"/>
    <path d="M34 158 Q34 104 84 104 Q138 104 134 66" stroke="#eafff2" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.5"/>
    <ellipse cx="166" cy="32" rx="20" ry="15" fill="${f}" transform="rotate(-18 166 32)"/>
    <path d="M182 36 l18 4 l-16 6" stroke="#ff7b7b" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${eye(160, 26, 4, '#caffd8')}`,
  rustKnight: (f) => `
    <path d="M62 70 L138 70 L146 168 L54 168Z" fill="${f}"/>
    <path d="M74 70 L74 30 Q100 14 126 30 L126 70Z" fill="${f}"/>
    <path d="M100 16 Q100 2 124 4 Q112 16 104 24" fill="#c33"/>
    <rect x="82" y="46" width="36" height="7" rx="3" fill="#140b06"/>
    ${eye(91, 49, 3, '#ffb37b')}${eye(109, 49, 3, '#ffb37b')}
    <path d="M138 84 L172 70 L176 132 L142 148Z" fill="${f}" opacity="0.85"/>
    <path d="M62 88 L26 130" stroke="${f}" stroke-width="13" stroke-linecap="round"/>
    <path d="M26 130 l-12 30" stroke="#d9d9d9" stroke-width="6" stroke-linecap="round"/>
    <path d="M100 84 l12 22 l-12 22 l-12 -22Z" fill="#ffb37b" opacity="0.75"/>`,
  lanternEater: (f) => `
    <ellipse cx="100" cy="104" rx="62" ry="58" fill="${f}"/>
    <path d="M48 96 Q100 130 152 96 Q146 148 100 150 Q54 148 48 96Z" fill="#1c1206"/>
    <path d="M62 104 l8 16 l8 -14 M92 112 l8 16 l8 -14 M122 104 l8 16 l8 -14" fill="#fff3d6"/>
    <path d="M100 46 L100 26 M84 26 h32" stroke="${f}" stroke-width="7" stroke-linecap="round"/>
    ${eye(72, 72, 6)}${eye(128, 72, 6)}`,
  gloomArcher: (f) => `
    <path d="M100 30 L132 74 L124 168 L76 168 L68 74Z" fill="${f}"/>
    <ellipse cx="100" cy="62" rx="22" ry="26" fill="#0d0a1c" opacity="0.8"/>
    ${eye(92, 60, 4, '#c9b3ff')}${eye(108, 60, 4, '#c9b3ff')}
    <path d="M140 40 Q178 100 140 160" stroke="#c9b3ff" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M140 40 L140 160" stroke="#e8e2ff" stroke-width="2"/>
    <path d="M96 100 L146 100 M146 100 l-14 -7 M146 100 l-14 7" stroke="#e8e2ff" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  magmaGolem: (f) => `
    <path d="M52 62 L148 62 L162 168 L38 168Z" fill="${f}"/>
    <path d="M70 62 L76 28 L124 28 L130 62Z" fill="${f}"/>
    <path d="M52 78 L16 128 M148 78 L184 128" stroke="${f}" stroke-width="24" stroke-linecap="round"/>
    <path d="M60 110 l26 14 l-10 22 M128 96 l-18 24 l22 16" stroke="#ffd23e" stroke-width="5" fill="none" stroke-linecap="round"/>
    ${eye(86, 46, 5, '#ffd23e')}${eye(114, 46, 5, '#ffd23e')}
    <path d="M82 128 h36" stroke="#ffd23e" stroke-width="6" stroke-linecap="round"/>`,
  paleMatriarch: (f) => `
    <ellipse cx="46" cy="76" rx="44" ry="26" fill="${f}" opacity="0.65" transform="rotate(-28 46 76)"/>
    <ellipse cx="154" cy="76" rx="44" ry="26" fill="${f}" opacity="0.65" transform="rotate(28 154 76)"/>
    <path d="M100 30 L128 76 L120 170 L80 170 L72 76Z" fill="${f}"/>
    <ellipse cx="100" cy="58" rx="19" ry="24" fill="#1c0a16" opacity="0.8"/>
    ${eye(92, 56, 4, '#ffb3d9')}${eye(108, 56, 4, '#ffb3d9')}
    <path d="M72 100 L34 140 M128 100 L166 140" stroke="${f}" stroke-width="11" stroke-linecap="round"/>
    <circle cx="100" cy="118" r="10" fill="#ffb3d9" opacity="0.85"/>`,
  oathboundDuelist: (f) => `
    <path d="M100 34 L130 78 L122 168 L78 168 L70 78Z" fill="${f}"/>
    <ellipse cx="100" cy="58" rx="20" ry="24" fill="#0a1620" opacity="0.85"/>
    <path d="M78 40 Q100 22 122 40 L116 30 Q100 18 84 30Z" fill="#e8f4ff" opacity="0.8"/>
    ${eye(92, 58, 4, '#a8e6ff')}${eye(108, 58, 4, '#a8e6ff')}
    <path d="M126 92 L178 62" stroke="${f}" stroke-width="11" stroke-linecap="round"/>
    <path d="M178 62 L196 40" stroke="#e8f4ff" stroke-width="5" stroke-linecap="round"/>
    <path d="M74 96 L40 128" stroke="${f}" stroke-width="11" stroke-linecap="round"/>`,
  hollowKing: (f) => `
    <path d="M44 84 L156 84 L168 178 L32 178Z" fill="${f}"/>
    <path d="M58 84 L52 34 L78 58 L100 22 L122 58 L148 34 L142 84Z" fill="#f2c14e"/>
    <ellipse cx="100" cy="108" rx="34" ry="40" fill="#0d0818"/>
    ${eye(86, 100, 6, '#c9b3ff')}${eye(114, 100, 6, '#c9b3ff')}
    <path d="M84 132 Q100 122 116 132" stroke="#c9b3ff" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M44 104 L8 150 M156 104 L192 150" stroke="${f}" stroke-width="20" stroke-linecap="round"/>
    <circle cx="100" cy="162" r="11" fill="#c9b3ff"/>
    <circle cx="100" cy="162" r="20" fill="#c9b3ff" opacity="0.25"/>`,
};

export function enemyArt(enemy) {
  const id = `${enemy.id}${enemy.hue}`;
  const shape = SHAPES[enemy.id] || SHAPES.ashMoth;
  return `<svg viewBox="0 0 200 200" class="enemy-svg" aria-hidden="true">
    ${glowDefs(id, enemy.hue)}
    <circle cx="100" cy="104" r="92" fill="url(#h${id})"/>
    ${shape(`url(#g${id})`)}
  </svg>`;
}

// The lantern-bearer: a small cloaked figure holding the last light.
export function heroArt() {
  return `<svg viewBox="0 0 200 200" class="hero-svg" aria-hidden="true">
    ${glowDefs('hero', 38)}
    <circle cx="132" cy="96" r="62" fill="url(#hhero)"/>
    <path d="M84 34 Q116 40 118 84 L124 172 L58 172 L64 84 Q66 40 84 34Z" fill="url(#ghero)"/>
    <ellipse cx="91" cy="66" rx="19" ry="23" fill="#1c1006"/>
    ${eye(84, 64, 3.5)}${eye(98, 64, 3.5)}
    <path d="M112 104 L140 92" stroke="hsl(38 70% 38%)" stroke-width="12" stroke-linecap="round"/>
    <path d="M140 92 L140 78" stroke="#f2c14e" stroke-width="4"/>
    <rect x="126" y="78" width="28" height="36" rx="5" fill="#2a1a08" stroke="#f2c14e" stroke-width="3"/>
    <circle cx="140" cy="96" r="9" fill="#ffd23e"/>
    <circle cx="140" cy="96" r="17" fill="#ffd23e" opacity="0.35"/>
    <path d="M66 110 L44 146" stroke="hsl(38 70% 38%)" stroke-width="11" stroke-linecap="round"/>
  </svg>`;
}

// A tiny lantern glyph used as the game's mark.
export function lanternMark(size = 28) {
  return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
    <path d="M24 4 v6 M16 10 h16" stroke="#f2c14e" stroke-width="3" stroke-linecap="round"/>
    <rect x="13" y="10" width="22" height="30" rx="4" fill="#2a1a08" stroke="#f2c14e" stroke-width="3"/>
    <circle cx="24" cy="25" r="7" fill="#ffd23e"/>
    <circle cx="24" cy="25" r="12" fill="#ffd23e" opacity="0.3"/>
  </svg>`;
}
