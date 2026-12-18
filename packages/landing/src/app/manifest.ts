import type { MetadataRoute } from 'next';
import { BASE_PATH, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE } from '@/lib/seo';

export const dynamic = 'force-static';

const manifest = (): MetadataRoute.Manifest => ({
  name: SITE_TITLE,
  short_name: SITE_NAME,
  description: SITE_DESCRIPTION,
  start_url: `${BASE_PATH}/simulation/`,
  scope: `${BASE_PATH}/`,
  display: 'standalone',
  background_color: '#FFFFFF',
  theme_color: '#141412',
  icons: [
    { src: `${BASE_PATH}/icon.svg`, sizes: 'any', type: 'image/svg+xml' },
    {
      src: `${BASE_PATH}/apple-touch-icon.png`,
      sizes: '180x180',
      type: 'image/png'
    },
    {
      src: `${BASE_PATH}/logo.png`,
      sizes: 'any',
      type: 'image/png'
    }
  ]
});

export default manifest;
