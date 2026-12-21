import { useEffect, useMemo, useState } from 'react'
import { agencyConfig } from '../config/agency.config'
import type { Property } from '../services/properties'
import { PropertyPhoto } from './PropertyPhoto'

interface PropertyImageShowcaseProps {
  properties: Property[]
  reducedMotion: boolean
  onActiveProperty: (property: Property | undefined) => void
}

export function PropertyImageShowcase({
  properties,
  reducedMotion,
  onActiveProperty,
}: PropertyImageShowcaseProps) {
  const [selectedIndex, setActiveIndex] = useState(0)
  const activeIndex = properties.length ? selectedIndex % properties.length : 0
  const [playing, setPlaying] = useState(true)
  const activeProperty = properties[activeIndex]
  const visibleProperties = useMemo(() => {
    if (properties.length < 2) return properties
    return [activeProperty, properties[(activeIndex + 1) % properties.length]]
  }, [activeIndex, activeProperty, properties])

  useEffect(() => {
    onActiveProperty(activeProperty)
  }, [activeProperty, onActiveProperty])

  useEffect(() => {
    if (properties.length < 2 || reducedMotion || !playing) return

    let timer: number | undefined
    function stop() {
      if (timer !== undefined) window.clearInterval(timer)
      timer = undefined
    }
    function start() {
      stop()
      if (document.visibilityState !== 'visible') return
      timer = window.setInterval(() => {
        setActiveIndex((index) => (index + 1) % properties.length)
      }, 8000)
    }
    function onVisibilityChange() {
      if (document.visibilityState === 'visible') start()
      else stop()
    }

    start()
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [playing, properties.length, reducedMotion])

  if (!properties.length) return null

  function move(direction: -1 | 1) {
    setActiveIndex((index) => (index + direction + properties.length) % properties.length)
  }

  return (
    <div className="property-showcase" role="group" aria-label="Featured residences">
      {visibleProperties.map((property) => {
        const propertyIndex = properties.indexOf(property)
        const image = property.images[0]
        return (
          <PropertyPhoto
            key={`${property.id}-${image.src}`}
            className={`property-showcase__image${propertyIndex === activeIndex ? ' is-active' : ''}`}
            fallbackClassName={`property-showcase__image property-showcase__placeholder${propertyIndex === activeIndex ? ' is-active' : ''}`}
            image={image}
            propertyName={property.name}
            propertySlug={property.slug}
            propertyType={property.type}
            neighborhood={property.neighborhood}
            location={property.location}
            imageWidth={1800}
            sizes="100vw"
            ariaHidden={propertyIndex !== activeIndex}
            isDemo={property.isDemo}
          />
        )
      })}
      <div className="property-showcase__caption" aria-live="polite">
        <span>{activeProperty.name}</span>
        <span>{activeProperty.neighborhood || activeProperty.location || agencyConfig.brand.city}</span>
      </div>
      {properties.length > 1 && (
        <div className="property-showcase__controls">
          <button type="button" onClick={() => move(-1)} aria-label="Previous featured residence">‹</button>
          {!reducedMotion && (
            <button
              type="button"
              onClick={() => setPlaying((current) => !current)}
              aria-label={playing ? 'Pause featured residences' : 'Play featured residences'}
              aria-pressed={!playing}
            >
              {playing ? 'Pause' : 'Play'}
            </button>
          )}
          <button type="button" onClick={() => move(1)} aria-label="Next featured residence">›</button>
        </div>
      )}
    </div>
  )
}
