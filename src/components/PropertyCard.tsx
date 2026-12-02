import { Link } from 'react-router-dom'
import { formatPropertyPrice, type Property } from '../services/properties'

interface PropertyCardProps {
  property: Property
}

export function PropertyCard({ property }: PropertyCardProps) {
  return (
    <article className="group text-[var(--agency-color-text-dark)]">
      <Link to={`/properties/${property.slug}`} className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--agency-color-accent-dark)]">
        <div className="relative aspect-[4/5] overflow-hidden bg-[var(--agency-color-muted)]">
          {property.images[0] ? (
            <img
              src={property.images[0].src}
              alt={`${property.name}, ${property.isDemo ? 'a demo ' : ''}${property.type.toLowerCase()} in ${property.location}`}
              loading="lazy"
              className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="grid h-full place-items-center bg-[var(--agency-color-muted)] text-[10px] uppercase tracking-[0.18em] text-[var(--agency-color-text-dark)]/55">Images forthcoming</div>
          )}
          {property.isDemo && <span className="absolute left-4 top-4 bg-[var(--agency-color-ink)]/85 px-3 py-2 text-[9px] uppercase tracking-[0.2em] text-[var(--agency-color-accent-light)]">Demo</span>}
          <span className="absolute right-4 top-4 bg-[var(--agency-color-ink)]/80 px-3 py-2 text-[9px] uppercase tracking-[0.14em] text-white">{property.availability}</span>
        </div>
        <div className="flex items-start justify-between gap-4 border-b border-[var(--agency-color-text-dark)]/15 py-5">
          <div>
            <h2 className="font-serif-display text-2xl">{property.name}</h2>
            <p className="mt-2 text-xs uppercase tracking-[0.16em] text-[var(--agency-color-text-dark)]/55">{property.neighborhood}, {property.location}</p>
            <p className="mt-3 text-[10px] uppercase tracking-[0.14em] text-[var(--agency-color-text-dark)]/48">{property.bedrooms} beds · {property.bathrooms} baths · {property.areaSqFt.toLocaleString()} sq ft</p>
          </div>
          <p className="shrink-0 text-right text-xs text-[var(--agency-color-text-dark)]/70">{formatPropertyPrice(property)}</p>
        </div>
      </Link>
    </article>
  )
}
