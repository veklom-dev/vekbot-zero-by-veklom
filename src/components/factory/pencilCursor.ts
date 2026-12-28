/**
 * Ink-Aware 3D Architectural Pencil Cursor
 * 36x36 inline SVG pinned precisely at the graphite tip (3, 32).
 */
export function buildPencilCursorCss(inkHex: string): string {
  const safeHex = /^#[0-9A-Fa-f]{6}$/.test(inkHex) ? inkHex : '#F8FAFC';

  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">',
    '<defs>',
    '<filter id="s" x="-20%" y="-20%" width="140%" height="140%">',
    '<feDropShadow dx="1" dy="2" stdDeviation="1.4" flood-color="#000000" flood-opacity="0.55"/>',
    '</filter>',
    '</defs>',
    '<g filter="url(#s)">',
    // Pencil body rotated 45 deg pointing down-left to (3, 32)
    `<polygon points="10,21 25,6 30,11 15,26" fill="${safeHex}" stroke="#090E1A" stroke-width="1.2" stroke-linejoin="round"/>`,
    // Highlight facet for 3D bevel depth
    '<polygon points="10,21 25,6 27.5,8.5 12.5,23.5" fill="#FFFFFF" fill-opacity="0.34"/>',
    // Eraser ferrule & metallic collar
    '<polygon points="24,7 27,4 32,9 29,12" fill="#E2E8F0" stroke="#090E1A" stroke-width="1"/>',
    '<polygon points="26.5,4.5 29,2 34,7 31.5,9.5" fill="#F43F5E" stroke="#090E1A" stroke-width="1"/>',
    // Sharpened wood cone
    '<polygon points="10,21 15,26 6,29" fill="#E5C199" stroke="#090E1A" stroke-width="1" stroke-linejoin="round"/>',
    // Graphite tip pinned at (3, 32)
    `<polygon points="6,29 8.5,26.8 3,32" fill="${safeHex}" stroke="#090E1A" stroke-width="0.9"/>`,
    `<circle cx="3" cy="32" r="1.4" fill="${safeHex}"/>`,
    '</g>',
    '</svg>',
  ].join('');

  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 3 32, crosshair`;
}
