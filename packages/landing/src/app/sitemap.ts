import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

export const dynamic = 'force-static';

const ROUTES = [
  'simulation',
  'simulation/swiss',
  'simulation/swiss/full',
  'simulation/swiss/knockout',
  'simulation/league',
  'simulation/league/single',
  'simulation/league/double',
  'simulation/cup',
  'simulation/cup/single',
  'simulation/cup/double'
];

const sitemap = (): MetadataRoute.Sitemap => [
  {
    url: SITE_URL,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: 1
  },
  ...ROUTES.map((route) => ({
    url: `${SITE_URL}${route}/`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.8
  }))
];

export default sitemap;
