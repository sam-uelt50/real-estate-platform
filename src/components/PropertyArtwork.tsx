
import type { PropertyType } from '../services/properties'

interface PropertyArtworkProps {
  propertyName: string
  propertyType: PropertyType
  propertySlug?: string
  ariaLabel?: string
  className?: string
  ariaHidden?: boolean
  showIllustration?: boolean
}

const propertyImages: Record<string, string> = {
  'bole-skyline-apartment': '/harbor-view-apartment.webp.jpg',
  'old-airport-garden-townhouse': '/oak-row-house.webp.jpg',
  'kazanchis-penthouse': '/foundry-penthouse.webp.jpg',
  'entoto-ridge-villa': '/ridgecrest-villa.webp.jpg',
}

const illustrationCaptions: Record<string, string> = {
  'bole-skyline-apartment': 'Bole · City views',
  'old-airport-garden-townhouse': 'Old Airport · Compound living',
  'kazanchis-penthouse': 'Kazanchis · City skyline',
  'entoto-ridge-villa': 'Yeka hills · Hillside setting',
}

export function PropertyArtwork({
  propertyName,
  propertyType,
  propertySlug,
  ariaLabel,
  className,
  ariaHidden = false,
  showIllustration = false,
}: PropertyArtworkProps) {
  const typeClass = propertyType
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')

  const imageSrc = !showIllustration && propertySlug
    ? propertyImages[propertySlug]
    : undefined

  const caption = propertySlug
    ? illustrationCaptions[propertySlug]
    : undefined

  return (
    <div
      role={ariaHidden ? undefined : 'img'}
      aria-label={
        ariaHidden
          ? undefined
          : ariaLabel ?? `${propertyName} property photograph`
      }
      aria-hidden={ariaHidden}
      className={`property-artwork property-artwork--${typeClass}${
        className ? ` ${className}` : ''
      }`}
    >
      {imageSrc ? (
        <img
          src={imageSrc}
          alt=""
          className="property-artwork__photo"
          loading="lazy"
          decoding="async"
          onError={(event) => {
            console.error(
              `Property image failed to load: ${imageSrc}`
            )
            event.currentTarget.style.display = 'none'
          }}
        />
      ) : (
        <div
          className="property-artwork__architecture"
          aria-hidden="true"
        >
          <span className="property-artwork__wing" />
          <span className="property-artwork__tower" />
          <span className="property-artwork__horizon" />
        </div>
      )}

      {imageSrc && caption && (
        <span className="property-artwork__label">
          Photography
        </span>
      )}

      <div
        className="property-artwork__caption"
        aria-hidden="true"
      >
        <span>
          {caption ?? `Property · ${propertyType}`}
        </span>
        <span>
          {imageSrc ? 'Property photography' : 'Image unavailable'}
        </span>
      </div>
    </div>
  )
}

/* Real property photographs */
