import { Link } from 'react-router-dom'
import { formatPropertyArea, formatPropertyPrice, type Property } from '../services/properties'
import { PropertyPhoto } from './PropertyPhoto'

interface PropertyCardProps {
  property: Property
}

export function PropertyCard({ property }: PropertyCardProps) {
  return (
    <article className="property-card group text-[var(--agency-color-text-dark)]">
      <Link to={`/properties/${property.slug}`} className="property-card__link block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--agency-color-accent-dark)]">
        <div className="relative aspect-[3/2] overflow-hidden bg-[var(--agency-color-muted)]">
          <PropertyPhoto
            image={property.images[0]}
            propertyName={property.name}
            propertySlug={property.slug}
            propertyType={property.type}
            neighborhood={property.neighborhood}
            location={property.location}
            sizes="(min-width: 1024px) 32vw, (min-width: 640px) 50vw, 100vw"
            className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.06]"
            fallbackClassName="property-photo-placeholder"
            isDemo={property.isDemo}
          />
          {property.isDemo && <span className="absolute left-4 top-4 bg-[var(--agency-color-ink)]/85 px-3 py-2 text-[9px] uppercase tracking-[0.2em] text-[var(--agency-color-accent-light)]">Demo</span>}
          <span className="absolute right-4 top-4 bg-[var(--agency-color-ink)]/80 px-3 py-2 text-[9px] uppercase tracking-[0.14em] text-white">{property.availability}</span>
        </div>
        <div className="property-card__details -mt-10 relative z-10 mx-4 flex items-start justify-between gap-4 border border-white/30 bg-[var(--agency-color-paper)] p-5 shadow-xl">
          <div>
            <h2 className="font-serif-display text-2xl">{property.name}</h2>
            <p className="mt-2 text-xs uppercase tracking-[0.16em] text-[var(--agency-color-text-dark)]/55">{property.neighborhood}, {property.location}</p>
            <p className="mt-3 text-[10px] uppercase tracking-[0.14em] text-[var(--agency-color-text-dark)]/48">{property.bedrooms} beds · {property.bathrooms} baths · {formatPropertyArea(property.areaSqFt)}</p>
          </div>
          <p className="shrink-0 text-right font-serif-display text-base text-[var(--agency-color-text-dark)]">{formatPropertyPrice(property)}</p>
        </div>
      </Link>
    </article>
  )
}
