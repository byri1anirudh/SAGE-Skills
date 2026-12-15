const ICONS: Record<string, string> = {
  flame:
    '<path d="M12 2c1 3.5 5 5.5 5 10.5A5 5 0 0 1 12 18a5 5 0 0 1-5-5.5c0-2 1-3.5 2-4.5 0 1.5.7 2.6 1.7 3C10.2 8 11 5 12 2z" fill="currentColor"/><path d="M12 11c.6 1.6 2.4 2.4 2.4 4.3A2.4 2.4 0 0 1 12 17.7a2.4 2.4 0 0 1-2.4-2.4c0-1.4 1.2-2 2.4-4.3z" fill="#FFE27A"/>',
  bolt: '<path d="M13.5 2 4 13.5h6.5L9.5 22 20 9.8h-6.6L13.5 2z" fill="currentColor"/>',
  heart:
    '<path d="M12 20.5s-8-4.7-8-11A4.5 4.5 0 0 1 12 6.6 4.5 4.5 0 0 1 20 9.5c0 6.3-8 11-8 11z" fill="currentColor"/><ellipse cx="8.3" cy="9" rx="1.6" ry="1.1" fill="#fff" opacity=".55" transform="rotate(-30 8.3 9)"/>',
  home: '<path d="M3 11 12 3.5 21 11v9a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H4.5A1.5 1.5 0 0 1 3 20v-9z" fill="currentColor"/>',
  dumbbell:
    '<rect x="1.5" y="8" width="4" height="8" rx="1.5" fill="currentColor"/><rect x="18.5" y="8" width="4" height="8" rx="1.5" fill="currentColor"/><rect x="5" y="6" width="3" height="12" rx="1.2" fill="currentColor"/><rect x="16" y="6" width="3" height="12" rx="1.2" fill="currentColor"/><rect x="8" y="10.5" width="8" height="3" rx="1" fill="currentColor"/>',
  shield:
    '<path d="M12 2 4 5v6.5c0 5 3.4 8.8 8 10.5 4.6-1.7 8-5.5 8-10.5V5l-8-3z" fill="currentColor"/>',
  user: '<circle cx="12" cy="8" r="4.5" fill="currentColor"/><path d="M3.5 21c.8-4.6 4.2-7 8.5-7s7.7 2.4 8.5 7z" fill="currentColor"/>',
  star: '<path d="m12 2.5 2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill="currentColor"/>',
  check:
    '<path d="m4.5 12.5 5 5 10-11" stroke="currentColor" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10.5" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" stroke="currentColor" stroke-width="2.6" fill="none"/>',
  close: '<path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  back: '<path d="M15 5 8 12l7 7" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  book: '<path d="M12 6.5C9.8 4.9 6.8 4.4 3.5 4.8v13.8c3.3-.4 6.3.1 8.5 1.7 2.2-1.6 5.2-2.1 8.5-1.7V4.8c-3.3-.4-6.3.1-8.5 1.7z" fill="currentColor"/><path d="M12 7v12.5" stroke="#000" stroke-opacity=".18" stroke-width="1.6"/>',
  trophy:
    '<path d="M7 3h10v5a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3" stroke="currentColor" stroke-width="2" fill="none"/><rect x="10.5" y="12" width="3" height="5" fill="currentColor"/><rect x="7" y="17" width="10" height="3.5" rx="1.2" fill="currentColor"/>',
  megaphone:
    '<path d="M3 10v4a1 1 0 0 0 1 1h2l1 5h3l-1-5h1l9 4V5l-9 4H4a1 1 0 0 0-1 1z" fill="currentColor"/>',
  code: '<path d="M8 7 3 12l5 5M16 7l5 5-5 5M14 4l-4 16" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  palette:
    '<path d="M12 3a9 9 0 0 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.3-1.6-1.3-2.8 0-1 .8-1.5 1.8-1.5H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z" fill="currentColor"/><circle cx="7.5" cy="11" r="1.5" fill="#fff"/><circle cx="10" cy="7" r="1.5" fill="#fff"/><circle cx="15" cy="7.5" r="1.5" fill="#fff"/>',
  chat: '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" fill="currentColor"/>',
  target:
    '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/>',
  briefcase:
    '<rect x="3" y="7" width="18" height="13" rx="2.5" fill="currentColor"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" stroke="currentColor" stroke-width="2" fill="none"/>',
  refresh:
    '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  pen: '<path d="M4 20l1-4.5L16 4.5a2 2 0 0 1 3 0l.5.5a2 2 0 0 1 0 3L8.5 19z" fill="currentColor"/>',
  search:
    '<circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" stroke-width="2.8" fill="none"/><path d="m15.5 15.5 5 5" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="currentColor"/><circle cx="12" cy="12" r="3.4" fill="#fff"/>',
  feather:
    '<path d="M12 23.2c-.6-4-.5-8.4.4-12.6" stroke="#0B5A70" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M12.6 1.2c5.4 3.2 6.6 10.4.6 14.6-5.8-3.6-6-10.8-.6-14.6z" fill="#14946A"/><path d="M12.6 2.8c4 2.8 4.8 8.6.4 11.6-4.2-3-4.4-8.8-.4-11.6z" fill="#3CCB8E"/><ellipse cx="12.8" cy="8.8" rx="3.3" ry="3.9" fill="#F5B400"/><ellipse cx="12.8" cy="9.1" rx="2.4" ry="2.9" fill="#11B5C6"/><ellipse cx="12.8" cy="9.4" rx="1.3" ry="1.7" fill="#1B2D78"/>',
  sound:
    '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
};

export const iconNames = Object.keys(ICONS);

export function iconSvg(name: string, size = 24, color?: string): string {
  const body = ICONS[name] ?? "";
  const style = color ? ` style="color:${color}"` : "";
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24"${style} aria-hidden="true">${body}</svg>`;
}
