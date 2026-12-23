import type { PropertyImage } from '../services/properties'
import { demoPropertyImageSources } from './demoPropertyImages.generated'

type GeneratedPropertySlug = keyof typeof demoPropertyImageSources

const localPropertyImageAliases = {
  'harbor-view-apartment': 'bole-skyline-apartment',
  'oak-row-house': 'old-airport-garden-townhouse',
  'foundry-penthouse': 'kazanchis-penthouse',
  'ridgecrest-villa': 'entoto-ridge-villa',
} as const satisfies Partial<Record<string, GeneratedPropertySlug>>

export function getCanonicalPropertySlug(slug: string | undefined): GeneratedPropertySlug | undefined {
  if (!slug) return undefined
  if (Object.prototype.hasOwnProperty.call(demoPropertyImageSources, slug)) {
    return slug as GeneratedPropertySlug
  }
  if (Object.prototype.hasOwnProperty.call(localPropertyImageAliases, slug)) {
    return localPropertyImageAliases[slug as keyof typeof localPropertyImageAliases]
  }
  return undefined
}

export function getLocalPropertyImages(
  slug: string | undefined,
  propertyName: string,
  neighborhood: string,
): PropertyImage[] | undefined {
  const generatedSlug = getCanonicalPropertySlug(slug)
  if (!generatedSlug) return undefined

  return demoPropertyImageSources[generatedSlug].map((image) => ({
    ...image,
    alt: `${propertyName} in ${neighborhood}`,
  }))
}
