
import { useState } from 'react'
import { agencyConfig } from '../config/agency.config'
import type { Property } from '../services/properties'
import { getOptimizedPropertyImageSrc } from '../services/properties'
import { getLocalPropertyImages } from '../data/localPropertyImages'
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

  const localFallbackEnabled =
    import.meta.env.VITE_LOCAL_PHOTO_FALLBACK === 'true' &&
    (!import.meta.env.PROD ||
      import.meta.env.VITE_ALLOW_DEMO_IN_PROD === 'true')

  const localImage =
    localFallbackEnabled && !image
      ? getLocalPropertyImages(propertySlug, propertyName, neighborhood)?.[0]
      : undefined

  const activeImage =
    (image && failedSource !== image.src ? image : undefined) ??
    (!image && localImage && failedSource !== localImage.src
      ? localImage
      : undefined)

  const usingLocalFallback = Boolean(!image && activeImage && localImage)
  const failedImage =
    failedSource === image?.src || failedSource === localImage?.src

  if (!activeImage) {
    return (
      <PropertyArtwork
        propertyName={propertyName}
        propertySlug={propertySlug}
        propertyType={propertyType}
        ariaLabel={`${propertyName} in ${neighborhood}, ${location}; architectural placeholder, photo unavailable`}
        className={fallbackClassName}
        ariaHidden={ariaHidden}
        showIllustration={failedImage}
      />
    )
  }

  return (
    <span
      className={`property-photo__frame${className ? ` ${className}` : ''}`}
      style={{
        backgroundColor:
          activeImage.placeholderColor ?? 'var(--agency-color-hero-stone)',
      }}
      aria-hidden={ariaHidden}
    >
      <img
        src={
          activeImage.srcSet
            ? activeImage.src
            : getOptimizedPropertyImageSrc(activeImage.src, imageWidth)
        }
        srcSet={activeImage.srcSet}
        alt={`${propertyName} in ${neighborhood}, ${location}`}
        width={activeImage.width}
        height={activeImage.height}
        loading="lazy"
        decoding="async"
        sizes={sizes ?? activeImage.sizes ?? '100vw'}
        className={`property-photo__image${loadedSource === activeImage.src ? ' is-loaded' : ''}`}
        style={{
          objectPosition: activeImage.objectPosition ?? '50% 50%',
        }}
        aria-hidden={ariaHidden}
        onLoad={() => setLoadedSource(activeImage.src)}
        onError={() => setFailedSource(activeImage.src)}
      />

      {(isDemo || usingLocalFallback) &&
        loadedSource === activeImage.src && (
          <span className="property-photo__label" aria-hidden="true">
            {agencyConfig.copy.samplePhotoLabel}
          </span>
        )}
    </span>
  )
}
