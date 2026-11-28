// 오리지널 캐릭터 "토리" — 빨간 망토와 나무칼을 든 주황 줄무늬 아기 고양이 모험가
// mood: idle(기본) · cheer(응원) · happy(기뻐하기) · think(생각하기) · sad(아쉬워하기) · surprise(놀람)

const FUR = '#F4A340';
const FUR_DARK = '#D9822B';
const CREAM = '#FFE9C9';
const INK = '#3B2A20';
const PINK = '#F28CA0';

function eyes(mood) {
  switch (mood) {
    case 'happy':
      return `<path d="M66 92 q12 -14 24 0 M110 92 q12 -14 24 0" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`;
    case 'think':
      return `<ellipse cx="78" cy="90" rx="9" ry="11" fill="${INK}"/><ellipse cx="122" cy="90" rx="9" ry="11" fill="${INK}"/>
        <circle cx="82" cy="84" r="3.5" fill="#fff"/><circle cx="126" cy="84" r="3.5" fill="#fff"/>
        <path d="M66 72 q12 -6 22 -2 M112 66 q12 -4 22 4" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
    case 'sad':
      return `<ellipse cx="78" cy="94" rx="8" ry="9" fill="${INK}"/><ellipse cx="122" cy="94" rx="8" ry="9" fill="${INK}"/>
        <circle cx="80" cy="91" r="3" fill="#fff"/><circle cx="124" cy="91" r="3" fill="#fff"/>
        <path d="M66 78 l20 -6 M134 78 l-20 -6" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
    case 'surprise':
      return `<circle cx="78" cy="90" r="12" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="122" cy="90" r="12" fill="#fff" stroke="${INK}" stroke-width="3"/>
        <circle cx="78" cy="91" r="6" fill="${INK}"/><circle cx="122" cy="91" r="6" fill="${INK}"/>`;
    case 'cheer':
      return `<ellipse cx="78" cy="90" rx="9" ry="12" fill="${INK}"/><ellipse cx="122" cy="90" rx="9" ry="12" fill="${INK}"/>
        <circle cx="81" cy="85" r="4" fill="#fff"/><circle cx="125" cy="85" r="4" fill="#fff"/>
        <path d="M64 74 l20 4 M136 74 l-20 4" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
    default:
      return `<ellipse cx="78" cy="90" rx="9" ry="11" fill="${INK}"/><ellipse cx="122" cy="90" rx="9" ry="11" fill="${INK}"/>
        <circle cx="81" cy="86" r="3.5" fill="#fff"/><circle cx="125" cy="86" r="3.5" fill="#fff"/>`;
  }
}

function mouth(mood) {
  switch (mood) {
    case 'happy':
    case 'cheer':
      return `<path d="M88 110 q12 20 24 0 z" fill="#8A2D2D"/><path d="M93 117 q7 6 14 0 q-7 -4 -14 0z" fill="${PINK}"/>`;
    case 'surprise':
      return `<ellipse cx="100" cy="117" rx="6" ry="8" fill="#8A2D2D"/>`;
    case 'sad':
      return `<path d="M91 118 q9 -7 18 0" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`;
    case 'think':
      return `<path d="M93 114 q7 3 14 -1" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`;
    default:
      return `<path d="M90 110 q5 6 10 0 q5 6 10 0" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`;
  }
}

function sword(x, y, angle, len = 58) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})">
    <rect x="-4" y="${-len}" width="8" height="${len}" rx="4" fill="#C98B4B" stroke="#8A5A2B" stroke-width="2"/>
    <rect x="-13" y="-4" width="26" height="8" rx="3" fill="#8A5A2B"/>
    <rect x="-3" y="4" width="6" height="14" rx="2" fill="#5C3B1E"/>
  </g>`;
}

const arm = (x, y, rot) =>
  `<ellipse cx="${x}" cy="${y}" rx="11" ry="19" transform="rotate(${rot} ${x} ${y})" fill="${FUR}" stroke="${FUR_DARK}" stroke-width="2"/>`;

function arms(mood) {
  switch (mood) {
    case 'cheer':
      return arm(60, 166, 20) + sword(152, 116, 25) + arm(146, 136, -40);
    case 'happy':
      return arm(56, 136, 40) + sword(154, 110, 15) + arm(144, 136, -40);
    case 'think':
      return `<ellipse cx="84" cy="132" rx="12" ry="10" fill="${FUR}" stroke="${FUR_DARK}" stroke-width="2"/>` + sword(146, 192, 160, 48) + arm(140, 170, -10);
    case 'sad':
      return arm(62, 170, 10) + sword(150, 178, 175, 52) + arm(140, 172, -8);
    case 'surprise':
      return arm(54, 146, 60) + sword(158, 140, 50) + arm(146, 146, -60);
    default:
      return arm(62, 168, 12) + sword(146, 176, 0) + arm(140, 170, -12);
  }
}

function deco(mood) {
  switch (mood) {
    case 'happy':
      return `<g fill="#FFC93C"><path d="M24 40 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4z"/><path d="M178 30 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3z"/><path d="M186 120 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3z"/></g>`;
    case 'think':
      return `<g><circle cx="176" cy="40" r="20" fill="#fff" stroke="#9BB0C8" stroke-width="3"/><text x="176" y="50" text-anchor="middle" font-size="28" font-weight="900" fill="#4A6A8A">?</text>
        <circle cx="158" cy="66" r="5" fill="#fff" stroke="#9BB0C8" stroke-width="2"/></g>`;
    case 'surprise':
      return `<g stroke="#FF8A3C" stroke-width="5" stroke-linecap="round"><path d="M30 34 l10 12 M20 60 l14 4 M170 34 l-10 12 M180 60 l-14 4"/></g>`;
    case 'cheer':
      return `<g fill="#FF6B6B"><path d="M26 54 q-6 -8 0 -12 q6 -2 6 6 q0 -8 6 -6 q6 4 0 12 l-6 6z"/></g>`;
    default:
      return '';
  }
}

export function toriSVG(mood = 'idle') {
  return `<svg class="tori tori-${mood}" viewBox="0 0 200 224" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="토리">
  ${deco(mood)}
  <!-- 꼬리 -->
  <path d="M138 196 q44 -4 38 -44 q-3 -16 -16 -10" fill="none" stroke="${FUR}" stroke-width="13" stroke-linecap="round"/>
  <path d="M168 150 q6 -6 -2 -10" fill="none" stroke="${FUR_DARK}" stroke-width="13" stroke-linecap="round"/>
  <!-- 망토 -->
  <path d="M64 132 Q36 192 56 212 L144 212 Q164 192 136 132 Z" fill="#D93A3A"/>
  <path d="M64 132 Q50 170 54 200" fill="none" stroke="#B02A2A" stroke-width="3"/>
  <!-- 발 -->
  <ellipse cx="80" cy="208" rx="15" ry="9" fill="${FUR}" stroke="${FUR_DARK}" stroke-width="2"/>
  <ellipse cx="120" cy="208" rx="15" ry="9" fill="${FUR}" stroke="${FUR_DARK}" stroke-width="2"/>
  <!-- 몸 -->
  <ellipse cx="100" cy="172" rx="42" ry="38" fill="${FUR}" stroke="${FUR_DARK}" stroke-width="2"/>
  <ellipse cx="100" cy="180" rx="26" ry="24" fill="${CREAM}"/>
  <!-- 목도리 -->
  <path d="M60 132 q40 20 80 0 l-3 13 q-37 16 -74 0z" fill="#2E86DE"/>
  <path d="M118 142 l12 24 l-14 -4 z" fill="#2E86DE"/>
  <!-- 귀 -->
  <path d="M46 64 L52 12 L90 44 Z" fill="${FUR}" stroke="${FUR_DARK}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M56 54 L59 28 L79 45 Z" fill="${PINK}"/>
  <path d="M154 64 L148 12 L110 44 Z" fill="${FUR}" stroke="${FUR_DARK}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M144 54 L141 28 L121 45 Z" fill="${PINK}"/>
  <!-- 머리 -->
  <ellipse cx="100" cy="90" rx="62" ry="53" fill="${FUR}" stroke="${FUR_DARK}" stroke-width="2"/>
  <ellipse cx="100" cy="110" rx="34" ry="22" fill="${CREAM}"/>
  <path d="M100 38 v13 M89 41 v10 M111 41 v10" stroke="${FUR_DARK}" stroke-width="5" stroke-linecap="round"/>
  <path d="M40 86 h12 M40 96 h10 M160 86 h-12 M160 96 h-10" stroke="${FUR_DARK}" stroke-width="4" stroke-linecap="round"/>
  ${eyes(mood)}
  <ellipse cx="64" cy="108" rx="9" ry="5.5" fill="#F7A0A0" opacity=".7"/>
  <ellipse cx="136" cy="108" rx="9" ry="5.5" fill="#F7A0A0" opacity=".7"/>
  <path d="M94 101 h12 l-6 7 z" fill="${PINK}" stroke-linejoin="round"/>
  ${mouth(mood)}
  <path d="M66 106 l-28 -6 M66 112 l-28 2 M134 106 l28 -6 M134 112 l28 2" stroke="${INK}" stroke-width="2" stroke-linecap="round" opacity=".55"/>
  ${arms(mood)}
</svg>`;
}

export const TORI_MOODS = ['idle', 'cheer', 'happy', 'think', 'sad', 'surprise'];
