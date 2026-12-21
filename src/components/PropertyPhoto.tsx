import { useState } from 'react'
import { agencyConfig } from '../config/agency.config'
import type { Property } from '../services/properties'
import { getOptimizedPropertyImageSrc } from '../services/properties'
import { PropertyArtwork } from './PropertyArtwork'

interface PropertyPhotoProps {
  propertyName: string
  propertySlug?: string
  propertyType: Property['type']
  neighborhood: string
  location: string
  image?: Property['images'][number]
  imageWidth?: number
  sizes?: string
  className?: string
  fallbackClassName?: string
  ariaHidden?: boolean
  isDemo?: boolean
}

export function PropertyPhoto({
  propertyName,
  propertySlug,
  propertyType,
  neighborhood,
  location,
  image,
  imageWidth = 960,
  sizes,
  className = 'h-full w-full object-cover',
  fallbackClassName,
  ariaHidden = false,
  isDemo = false,
}: PropertyPhotoProps) {
  const [failedSource, setFailedSource] = useState<string>()
  const [loadedSource, setLoadedSource] = useState<string>()

  if (!image || failedSource === image.src) {
    return (
      <PropertyArtwork
        propertyName={propertyName}
        propertySlug={propertySlug}
        propertyType={propertyType}
        ariaLabel={`${propertyName} in ${neighborhood}, ${location}; architectural placeholder, photo unavailable`}
        className={fallbackClassName}
        ariaHidden={ariaHidden}
      />
    )
  }

  return (
    <span
      className={`property-photo__frame${className ? ` ${className}` : ''}`}
      style={{ backgroundColor: image.placeholderColor ?? 'var(--agency-color-hero-stone)' }}
      aria-hidden={ariaHidden}
    >
      <img
        src={image.srcSet ? image.src : getOptimizedPropertyImageSrc(image.src, imageWidth)}
        srcSet={image.srcSet}
        alt={image.alt || `${propertyName} in ${neighborhood}, ${location}`}
        width={image.width}
        height={image.height}
        loading="lazy"
        decoding="async"
        sizes={sizes ?? image.sizes ?? '100vw'}
        className={`property-photo__image${loadedSource === image.src ? ' is-loaded' : ''}`}
        style={{ objectPosition: image.objectPosition ?? '50% 50%' }}
        aria-hidden={ariaHidden}
        onLoad={() => setLoadedSource(image.src)}
        onError={() => setFailedSource(image.src)}
      />
      {isDemo && loadedSource === image.src && (
        <span className="property-photo__label" aria-hidden="true">{agencyConfig.copy.samplePhotoLabel}</span>
      )}
    </span>
  )
}
