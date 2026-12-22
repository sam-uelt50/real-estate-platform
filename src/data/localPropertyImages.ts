
import type { PropertyImage } from '../services/properties'

const localImages: Record<string, PropertyImage> = {
  // Bole
  'harbor-view-apartment': {
    src: '/demo-properties/optimized/bole-skyline-apartment-1200.webp',
    srcSet: [
      '/demo-properties/optimized/bole-skyline-apartment-800.webp 800w',
      '/demo-properties/optimized/bole-skyline-apartment-1200.webp 1200w',
      '/demo-properties/optimized/bole-skyline-apartment-1600.webp 1600w',
    ].join(', '),
    sizes: '(max-width: 768px) 100vw, 50vw',
    alt: 'Bole Skyline Apartment',
  },
  'bole-skyline-apartment': {
    src: '/demo-properties/optimized/bole-skyline-apartment-1200.webp',
    srcSet: [
      '/demo-properties/optimized/bole-skyline-apartment-800.webp 800w',
      '/demo-properties/optimized/bole-skyline-apartment-1200.webp 1200w',
      '/demo-properties/optimized/bole-skyline-apartment-1600.webp 1600w',
    ].join(', '),
    sizes: '(max-width: 768px) 100vw, 50vw',
    alt: 'Bole Skyline Apartment',
  },

  // Old Airport
  'oak-row-house': {
    src: '/demo-properties/optimized/old-airport-garden-townhouse-1200.webp',
    srcSet: [
      '/demo-properties/optimized/old-airport-garden-townhouse-800.webp 800w',
      '/demo-properties/optimized/old-airport-garden-townhouse-1200.webp 1200w',
      '/demo-properties/optimized/old-airport-garden-townhouse-1600.webp 1600w',
    ].join(', '),
    sizes: '(max-width: 768px) 100vw, 50vw',
    alt: 'Old Airport Garden Townhouse',
  },
  'old-airport-garden-townhouse': {
    src: '/demo-properties/optimized/old-airport-garden-townhouse-1200.webp',
    srcSet: [
      '/demo-properties/optimized/old-airport-garden-townhouse-800.webp 800w',
      '/demo-properties/optimized/old-airport-garden-townhouse-1200.webp 1200w',
      '/demo-properties/optimized/old-airport-garden-townhouse-1600.webp 1600w',
    ].join(', '),
    sizes: '(max-width: 768px) 100vw, 50vw',
    alt: 'Old Airport Garden Townhouse',
  },

  // Kazanchis
  'foundry-penthouse': {
    src: '/demo-properties/optimized/kazanchis-penthouse-1200.webp',
    srcSet: [
      '/demo-properties/optimized/kazanchis-penthouse-800.webp 800w',
      '/demo-properties/optimized/kazanchis-penthouse-1200.webp 1200w',
      '/demo-properties/optimized/kazanchis-penthouse-1600.webp 1600w',
    ].join(', '),
    sizes: '(max-width: 768px) 100vw, 50vw',
    alt: 'Kazanchis Penthouse',
  },
  'kazanchis-penthouse': {
    src: '/demo-properties/optimized/kazanchis-penthouse-1200.webp',
    srcSet: [
      '/demo-properties/optimized/kazanchis-penthouse-800.webp 800w',
      '/demo-properties/optimized/kazanchis-penthouse-1200.webp 1200w',
      '/demo-properties/optimized/kazanchis-penthouse-1600.webp 1600w',
    ].join(', '),
    sizes: '(max-width: 768px) 100vw, 50vw',
    alt: 'Kazanchis Penthouse',
  },

  // Entoto Ridge
  'ridgecrest-villa': {
    src: '/demo-properties/optimized/entoto-ridge-villa-1200.webp',
    srcSet: [
      '/demo-properties/optimized/entoto-ridge-villa-800.webp 800w',
      '/demo-properties/optimized/entoto-ridge-villa-1200.webp 1200w',
      '/demo-properties/optimized/entoto-ridge-villa-1600.webp 1600w',
    ].join(', '),
    sizes: '(max-width: 768px) 100vw, 50vw',
    alt: 'Entoto Ridge Villa',
  },
  'entoto-ridge-villa': {
    src: '/demo-properties/optimized/entoto-ridge-villa-1200.webp',
    srcSet: [
      '/demo-properties/optimized/entoto-ridge-villa-800.webp 800w',
      '/demo-properties/optimized/entoto-ridge-villa-1200.webp 1200w',
      '/demo-properties/optimized/entoto-ridge-villa-1600.webp 1600w',
    ].join(', '),
    sizes: '(max-width: 768px) 100vw, 50vw',
    alt: 'Entoto Ridge Villa',
  },
}

export function getLocalPropertyImage(
  slug?: string,
): PropertyImage | undefined {
  if (!slug) return undefined
  return localImages[slug]
}
