// Countries and interests a live can be filed under, for the feed's rows and filters.
export const COUNTRIES = {
  US: 'United States', CA: 'Canada', MX: 'Mexico', BR: 'Brazil', GB: 'United Kingdom', IE: 'Ireland', FR: 'France',
  DE: 'Germany', ES: 'Spain', IT: 'Italy', NL: 'Netherlands', SE: 'Sweden', NG: 'Nigeria', GH: 'Ghana', KE: 'Kenya',
  ZA: 'South Africa', IN: 'India', PH: 'Philippines', JP: 'Japan', KR: 'South Korea', AU: 'Australia', JM: 'Jamaica',
};
export const countryName = (code) => COUNTRIES[code] || (code ? code : 'Somewhere');

export const INTERESTS = ['Talk', 'Music', 'Gaming', 'Trivia', 'Art', 'Sports', 'Comedy', 'Learning'];

// a country's flag, from its two-letter code
export const flagOf = (code) => (/^[A-Z]{2}$/.test(code || '') ? String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '🌐');
