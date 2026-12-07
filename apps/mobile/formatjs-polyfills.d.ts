// The FormatJS polyfills are side-effect-only imports (Tech.md 11). TypeScript cannot resolve
// their subpaths, so declare them here to keep `pnpm typecheck` clean.
declare module '@formatjs/intl-getcanonicallocales/polyfill.js';
declare module '@formatjs/intl-locale/polyfill.js';
declare module '@formatjs/intl-pluralrules/polyfill.js';
declare module '@formatjs/intl-numberformat/polyfill.js';
declare module '@formatjs/intl-numberformat/locale-data/en.js';
declare module '@formatjs/intl-datetimeformat/polyfill.js';
declare module '@formatjs/intl-datetimeformat/locale-data/en.js';
declare module '@formatjs/intl-datetimeformat/add-golden-tz.js';
