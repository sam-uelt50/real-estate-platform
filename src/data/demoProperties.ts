import { agencyConfig } from '../config/agency.config'
import type { Property, PropertyPhotoCredit } from '../services/properties'
import { demoPropertyImageSources } from './demoPropertyImages.generated'

const demoAgent = {
  name: agencyConfig.contact.name,
  role: agencyConfig.contact.role,
  email: agencyConfig.contact.email,
  phone: agencyConfig.contact.phone,
  whatsappNumber: agencyConfig.contact.whatsappNumber,
}

type DemoPropertySlug = keyof typeof demoPropertyImageSources

const imagePositions: Record<DemoPropertySlug, string> = {
  'bole-skyline-apartment': '50% 65%',
  'old-airport-garden-townhouse': '50% 48%',
  'kazanchis-penthouse': '50% 52%',
  'entoto-ridge-villa': '50% 50%',
}

const photoCredits: Partial<Record<DemoPropertySlug, PropertyPhotoCredit[]>> = {}

function propertyImages(slug: DemoPropertySlug, title: string, neighborhood: string) {
  return demoPropertyImageSources[slug].map((image, index) => {
    const credit = photoCredits[slug]?.[index]
    return {
      ...image,
      alt: `${title} in ${neighborhood}, ${agencyConfig.brand.city}`,
      objectPosition: imagePositions[slug],
      ...(credit ? { credit } : {}),
    }
  })
}

export const demoProperties: Property[] = [
  {
    id: 'test-agency-a-bole-skyline-apartment',
    isDemo: true,
    slug: 'bole-skyline-apartment',
    name: 'Bole Skyline Apartment',
    location: agencyConfig.brand.city,
    neighborhood: agencyConfig.brand.neighborhoods.bole,
    type: 'Apartment',
    transactionType: 'Sale',
    availability: 'Available',
    price: 12500000,
    bedrooms: 2,
    bathrooms: 2,
    areaSqFt: 1500,
    description: 'Sample listing in Bole with an open-plan layout and balcony. Generator backup, parking, water storage, security arrangements, and access to main roads are illustrative details to confirm.',
    features: ['Open-plan living', 'Balcony', 'Main-road access (sample)'],
    amenities: ['Generator backup (sample)', 'Parking (confirm)', 'Water tank (confirm)', 'Security arrangements (confirm)'],
    images: propertyImages('bole-skyline-apartment', 'Bole Skyline Apartment', agencyConfig.brand.neighborhoods.bole),
    agent: demoAgent,
  },
  {
    id: 'test-agency-a-old-airport-garden-townhouse',
    isDemo: true,
    slug: 'old-airport-garden-townhouse',
    name: 'Old Airport Garden Townhouse',
    location: agencyConfig.brand.city,
    neighborhood: agencyConfig.brand.neighborhoods.oldAirport,
    type: 'House',
    transactionType: 'Rent',
    availability: 'Available',
    price: 65000,
    bedrooms: 3,
    bathrooms: 2,
    areaSqFt: 2400,
    description: 'Sample townhouse concept in Old Airport, with a garden and compound setting. Parking, water storage, generator backup, security arrangements, and nearby road access should be confirmed for any real listing.',
    features: ['Garden', 'Separate dining area', 'Compound setting (sample)'],
    amenities: ['Parking (confirm)', 'Water tank (confirm)', 'Generator backup (confirm)', 'Security arrangements (confirm)'],
    images: propertyImages('old-airport-garden-townhouse', 'Old Airport Garden Townhouse', agencyConfig.brand.neighborhoods.oldAirport),
    agent: demoAgent,
  },
  {
    id: 'test-agency-a-kazanchis-penthouse',
    isDemo: true,
    slug: 'kazanchis-penthouse',
    name: 'Kazanchis Penthouse',
    location: agencyConfig.brand.city,
    neighborhood: agencyConfig.brand.neighborhoods.kazanchis,
    type: 'Penthouse',
    transactionType: 'Rent',
    availability: 'Available',
    price: 45000,
    bedrooms: 2,
    bathrooms: 2,
    areaSqFt: 1750,
    description: 'Sample penthouse in Kazanchis with a flexible layout and city-facing windows. Generator backup, water tank, parking, building security, and main-road access are details to verify directly.',
    features: ['City-facing windows', 'Flexible living space', 'Sample roof terrace'],
    amenities: ['Generator backup (confirm)', 'Water tank (confirm)', 'Parking (confirm)', 'Security arrangements (confirm)'],
    images: propertyImages('kazanchis-penthouse', 'Kazanchis Penthouse', agencyConfig.brand.neighborhoods.kazanchis),
    agent: demoAgent,
  },
  {
    id: 'test-agency-a-entoto-ridge-villa',
    isDemo: true,
    slug: 'entoto-ridge-villa',
    name: 'Entoto Ridge Villa',
    location: agencyConfig.brand.city,
    neighborhood: agencyConfig.brand.neighborhoods.yekaHills,
    type: 'Villa',
    transactionType: 'Sale',
    availability: 'Available',
    price: 18500000,
    bedrooms: 4,
    bathrooms: 3,
    areaSqFt: 3200,
    description: 'Sample hillside villa in Yeka hills with a garden and covered terrace. Compound details, parking, water storage, backup power, security arrangements, and routes to main roads should be confirmed.',
    features: ['Garden outlook', 'Covered terrace', 'Guest suite'],
    amenities: ['Compound setting (sample)', 'Parking (confirm)', 'Water tank (confirm)', 'Generator backup (confirm)', 'Security arrangements (confirm)'],
    images: propertyImages('entoto-ridge-villa', 'Entoto Ridge Villa', agencyConfig.brand.neighborhoods.yekaHills),
    agent: demoAgent,
  },
]
