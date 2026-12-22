export function getDrinkIcon(type, size = 24) {
  const s = `width="${size}" height="${size}"`;
  switch (type) {
    case 'water':
      return `<svg ${s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 2.8C12 2.8 5.5 10.2 5.5 14.8C5.5 18.4 8.4 21.2 12 21.2C15.6 21.2 18.5 18.4 18.5 14.8C18.5 10.2 12 2.8 12 2.8Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M9.1 15.1C9.1 16.8 10.2 18.1 11.7 18.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`;
    case 'coffee':
      return `<svg ${s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4.5 9.2H16V14.5C16 17.5 13.5 20 10.25 20C7 20 4.5 17.5 4.5 14.5V9.2Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M16 10.5H17.8C19.3 10.5 20.5 11.7 20.5 13.2C20.5 14.7 19.3 15.9 17.8 15.9H15.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M8 6.4C8 5.5 8.8 5.2 8.8 4.2M12.2 6.4C12.2 5.5 13 5.2 13 4.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
      </svg>`;
    case 'milktea':
      return `<svg ${s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6.8 8.5H17.2L15.9 19.2C15.8 20.1 15 20.8 14.1 20.8H9.9C9 20.8 8.2 20.1 8.1 19.2L6.8 8.5Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M5.5 8.5H18.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M12.2 8.5L13.8 3.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="10.2" cy="17.8" r="1" fill="currentColor"/>
        <circle cx="13.5" cy="17.6" r="1" fill="currentColor"/>
        <circle cx="11.9" cy="15.8" r="0.9" fill="currentColor"/>
      </svg>`;
    case 'lemontea':
      return `<svg ${s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6 7.5H18L16.7 19.3C16.6 20.2 15.8 20.8 14.9 20.8H9.1C8.2 20.8 7.4 20.2 7.3 19.3L6 7.5Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="15.8" cy="7.2" r="3.2" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.6"/>
        <path d="M15.8 5.4V9M14 7.2H17.6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
        <path d="M10.8 7.5L8.7 3.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
        <rect x="8.8" y="12.2" width="3.2" height="3.2" rx="0.7" transform="rotate(14 8.8 12.2)" stroke="currentColor" stroke-width="1.3"/>
      </svg>`;
    default:
      return getDrinkIcon('water', size);
  }
}

export const UI_ICONS = {
  today: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M12 3.2C12 3.2 6 10.1 6 14.5C6 17.8 8.7 20.5 12 20.5C15.3 20.5 18 17.8 18 14.5C18 10.1 12 3.2 12 3.2Z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M9.4 14.8C9.4 16.3 10.4 17.4 11.8 17.7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  stats: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M5 19.5H19" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><rect x="6" y="12.5" width="3" height="4.8" rx="1" stroke="currentColor" stroke-width="1.8"/><rect x="10.5" y="7" width="3" height="10.3" rx="1" stroke="currentColor" stroke-width="1.8"/><rect x="15" y="10" width="3" height="7.3" rx="1" stroke="currentColor" stroke-width="1.8"/></svg>`,
  settings: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="7.5" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.4" stroke="currentColor" stroke-width="1.8"/><path d="M12 4.5V6.2M12 17.8V19.5M4.5 12H6.2M17.8 12H19.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  plus: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 5V19M5 12H19" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  minus: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M5 12H19" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  chevronLeft: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M15 6L9 12L15 18" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  chevronRight: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M9 6L15 12L9 18" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  flame: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M12.6 2.8C12.6 2.8 17.5 6.8 17.5 12.6C17.5 16.4 15.1 19.6 12 20.5C8.5 19.5 6.5 16.5 6.5 13C6.5 10.6 7.8 8.4 9.2 7.2C9.2 9 10.1 10.1 10.1 10.1C10.5 7.2 12.6 2.8 12.6 2.8Z" fill="currentColor"/></svg>`,
  edit: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 20H8L18.5 9.5C19.3 8.7 19.3 7.3 18.5 6.5L17.5 5.5C16.7 4.7 15.3 4.7 14.5 5.5L4 16V20Z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>`,
  trash: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4.5 7H19.5M9.5 7V5.2C9.5 4.5 10 4 10.7 4H13.3C14 4 14.5 4.5 14.5 5.2V7M7.5 7L8.2 18.5C8.3 19.3 9 20 9.8 20H14.2C15 20 15.7 19.3 15.8 18.5L16.5 7" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  close: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>`,
  arrowUp: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 19V5M6 11L12 5L18 11" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  arrowDown: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 5V19M6 13L12 19L18 13" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bookmark: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6.5 4.5H17.5V19.8L12 16.1L6.5 19.8V4.5Z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>`,
  check: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M5 12.5L9.5 17L19 7.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  download: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M12 4V15M12 15L7.5 10.5M12 15L16.5 10.5M5 19H19" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  upload: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M12 15V4M12 4L7.5 8.5M12 4L16.5 8.5M5 19H19" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  share: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 3V14M12 3L8 7M12 3L16 7M6 11H5C4.4 11 4 11.4 4 12V19C4 19.6 4.4 20 5 20H19C19.6 20 20 19.6 20 19V12C20 11.4 19.6 11 19 11H18" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`
};
