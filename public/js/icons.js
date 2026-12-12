const ATTRS = 'width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

const PATHS = {
  logo: '<circle cx="9.5" cy="12" r="5" /><circle cx="14.5" cy="12" r="5" />',
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />',
  matches: '<path d="M8 7h12m0 0-3-3m3 3-3 3M16 17H4m0 0 3 3m-3-3 3-3" />',
  explore: '<circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />',
  requests: '<path d="M4 6h16v12H4z" /><path d="m4 7 8 6 8-6" />',
  pipeline: '<rect x="3" y="4" width="5" height="16" rx="1" /><rect x="10" y="4" width="5" height="11" rx="1" /><rect x="17" y="4" width="4" height="14" rx="1" />',
  profile: '<circle cx="12" cy="8" r="4" /><path d="M5 20a7 7 0 0 1 14 0" />',
  pricing: '<rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18" />',
  start: '<path d="M12 5v14M5 12h14" />',
  about: '<circle cx="12" cy="12" r="9" /><path d="M12 16v-4M12 8h.01" />',
  docs: '<path d="M8 7 3 12l5 5M16 7l5 5-5 5M13.5 5l-3 14" />',
  evaluation: '<path d="M4 19h16M7 16v-5M12 16V7M17 16v-8" />',
  judging: '<path d="M9 11l3 3L20 6" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />',
  bell: '<path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6" /><path d="M10 19a2 2 0 0 0 4 0" />',
  check: '<path d="M5 13l4 4L19 7" />',
  x: '<path d="M18 6 6 18M6 6l12 12" />',
  alert: '<circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" />',
  arrowLeft: '<path d="M19 12H5m0 0 6-6m-6 6 6 6" />',
  arrowRight: '<path d="M5 12h14m0 0-6-6m6 6-6 6" />',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" />',
  menu: '<path d="M4 7h16M4 12h16M4 17h16" />',
  download: '<path d="M12 4v11m0 0-4-4m4 4 4-4M4 19h16" />',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />',
  mapPin: '<path d="M12 21s-6-5.5-6-10a6 6 0 1 1 12 0c0 4.5-6 10-6 10z" /><circle cx="12" cy="11" r="2" />',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" />'
};

export function icon(name, size = 18) {
  const path = PATHS[name] || PATHS.about;
  const attrs = ATTRS.replace('width="18" height="18"', `width="${size}" height="${size}"`);
  return `<svg ${attrs}>${path}</svg>`;
}
