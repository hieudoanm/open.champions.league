export const SITE_NAME = 'open.champions.league';
export const SITE_TITLE =
  'open.champions.league — UEFA Champions League Swiss Simulator';
export const SITE_URL =
  'https://hieudoanm.github.io/open.champions.league/';
export const BASE_PATH =
  process.env.NODE_ENV === 'production' ? '/open.champions.league' : '';
export const GITHUB_URL =
  'https://github.com/hieudoanm/open.champions.league';

export const SITE_DESCRIPTION =
  'Simulate a UEFA Champions League on a pure Swiss system: 32 clubs, 15 rounds, 240 matches, 1–0.5–0 scoring, score-group pairings with no rematches, Buchholz tiebreakers — all in your browser.';

export const OG_IMAGE = {
  url: `${SITE_URL}og.png`,
  width: 1200,
  height: 630,
  alt: 'open.champions.league — Swiss-system Champions League simulator'
};

export const LOGO = `${BASE_PATH}/logo.svg`;

export const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}#website`,
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      inLanguage: 'en'
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${SITE_URL}#app`,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      url: SITE_URL,
      codeRepository: GITHUB_URL,
      applicationCategory: 'GameApplication',
      operatingSystem: 'Web',
      isAccessibleForFree: true,
      license: 'https://opensource.org/licenses/MIT',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
    }
  ]
};
