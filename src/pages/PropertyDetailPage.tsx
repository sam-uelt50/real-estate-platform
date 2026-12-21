import { useEffect, useState, type FormEvent } from 'react'
import { z } from 'zod'
import { Link, useParams } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { PropertyCard } from '../components/PropertyCard'
import { PropertyPhoto } from '../components/PropertyPhoto'
import { usePageMetadata } from '../hooks/usePageMetadata'
import { agencyConfig } from '../config/agency.config'
import {
  formatPropertyArea,
  formatPropertyPrice,
  getPropertyBySlug,
  getRelatedProperties,
  submitViewingRequest,
  type Property,
} from '../services/properties'
import { isDemoMode } from '../services/demoMode'

const viewingRequestSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(100, 'Name must be 100 characters or fewer.'),
  email: z.string().trim().email('Enter a valid email address.').max(254, 'Email must be 254 characters or fewer.'),
  phone: z.string().trim().transform((value, context) => {
    const digits = value.replace(/\D/g, '')
    const normalized = digits.startsWith('2519') && digits.length === 12
      ? `+${digits}`
      : digits.startsWith('09') && digits.length === 10
        ? `+2519${digits.slice(2)}`
        : ''
    if (!normalized) {
      context.addIssue({ code: 'custom', message: 'Enter +2519XXXXXXXX or local 09XXXXXXXX format.' })
      return z.NEVER
    }
    return normalized
  }),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid date.').refine((value) => {
    const selected = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(selected.getTime())
      && selected.toISOString().slice(0, 10) === value
      && value >= getAgencyToday()
  }, 'Choose today or a future date in Addis Ababa.'),
  time: z.enum(['Morning', 'Afternoon', 'Evening']),
  message: z.string().trim().max(500, 'Message must be 500 characters or fewer.'),
})

type ViewingField = keyof z.infer<typeof viewingRequestSchema>

function getAgencyToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: agencyConfig.timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const year = parts.find((part) => part.type === 'year')?.value
  const month = parts.find((part) => part.type === 'month')?.value
  const day = parts.find((part) => part.type === 'day')?.value
  if (!year || !month || !day) throw new Error('Could not determine today in the agency time zone.')
  return `${year}-${month}-${day}`
}

export function PropertyDetailPage() {
  const { slug = '' } = useParams()
  const [loadResult, setLoadResult] = useState<{
    slug: string
    property?: Property
    relatedProperties: Property[]
    error: boolean
  } | null>(null)
  const [selectedImage, setSelectedImage] = useState(0)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<ViewingField, string>>>({})
  const [submissionMode, setSubmissionMode] = useState<'demo' | 'stored' | null>(null)
  const [submissionError, setSubmissionError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const loading = loadResult?.slug !== slug
  const error = !loading && loadResult?.error === true
  const property = !loading && !error ? loadResult?.property ?? null : null
  const relatedProperties = property ? loadResult?.relatedProperties ?? [] : []
  const activeImageIndex = property?.images[selectedImage] ? selectedImage : 0
  const activeImage = property?.images[activeImageIndex]
  const activeImageCredit = activeImage?.credit
  const hasActiveImageCredit = Boolean(
    activeImageCredit?.photographer.trim() && activeImageCredit.license.trim(),
  )
  usePageMetadata(
    property ? `${property.name} | ${property.isDemo ? 'Demo property | ' : ''}${agencyConfig.brand.name}` : `Property | ${agencyConfig.brand.name}`,
    property ? `${property.name}, ${property.isDemo ? 'a demo ' : 'a '}${property.type.toLowerCase()} in ${property.location}. View details, amenities, and viewing options.` : `View property details from ${agencyConfig.brand.name}.`,
  )

  useEffect(() => {
    let active = true

    void getPropertyBySlug(slug)
      .then(async (item) => {
        if (!active) return
        if (!item) {
          setLoadResult({ slug, relatedProperties: [], error: false })
          return
        }
        const related = await getRelatedProperties(item)
        if (active) setLoadResult({ slug, property: item, relatedProperties: related, error: false })
      })
      .catch(() => {
        if (active) setLoadResult({ slug, relatedProperties: [], error: true })
      })

    return () => {
      active = false
    }
  }, [slug])

  async function handleViewingSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!property) return
    const form = event.currentTarget
    const formData = new FormData(form)
    const result = viewingRequestSchema.safeParse({
      name: formData.get('name'),
      email: formData.get('email'),
      phone: formData.get('phone'),
      date: formData.get('date'),
      time: formData.get('time'),
      message: formData.get('message') ?? '',
    })

    if (!result.success) {
      const errors: Partial<Record<ViewingField, string>> = {}
      for (const issue of result.error.issues) {
        const field = issue.path[0]
        if (typeof field === 'string' && !errors[field as ViewingField]) errors[field as ViewingField] = issue.message
      }
      setFieldErrors(errors)
      setSubmissionMode(null)
      return
    }

    setFieldErrors({})
    setSubmissionError('')
    setSubmitting(true)
    try {
      const mode = await submitViewingRequest({
        ...result.data,
        propertyId: property.id,
      })
      setSubmissionMode(mode)
      form.reset()
    } catch {
      setSubmissionError('Your viewing request could not be submitted. Please try again or contact the agent directly.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--agency-color-ink)] text-[var(--agency-color-text)]">
        <Navbar />
        <main className="mx-auto max-w-[1440px] px-5 pb-24 pt-36 sm:px-8">
          <div role="status" className="grid gap-8 lg:grid-cols-[1.4fr_0.6fr]">
            <div className="aspect-[3/2] animate-pulse bg-white/5" />
            <div className="animate-pulse bg-white/5" />
          </div>
        </main>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[var(--agency-color-ink)] text-[var(--agency-color-text)]">
        <Navbar />
        <main className="mx-auto max-w-3xl px-5 pb-24 pt-36 sm:px-8">
          <div role="alert" className="border border-red-300/25 bg-red-300/5 p-8">
            <h1 className="font-serif-display text-3xl">This property could not be loaded.</h1>
            <p className="mt-3 text-sm text-white/60">Please return to the collection and try again.</p>
            <Link to="/properties" className="mt-6 inline-flex border border-[var(--agency-color-accent)]/60 px-5 py-3 text-xs uppercase tracking-[0.15em] text-[var(--agency-color-accent-pale)] hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)]">Browse properties</Link>
          </div>
        </main>
      </div>
    )
  }

  if (!property) {
    return (
      <div className="min-h-screen bg-[var(--agency-color-ink)] text-[var(--agency-color-text)]">
        <Navbar />
        <main className="mx-auto max-w-3xl px-5 pb-24 pt-36 sm:px-8">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[var(--agency-color-accent)]">Property not found</p>
          <h1 className="mt-4 font-serif-display text-4xl">This residence is not in the collection.</h1>
          <Link to="/properties" className="mt-7 inline-flex border border-[var(--agency-color-accent)]/60 px-5 py-3 text-xs uppercase tracking-[0.15em] text-[var(--agency-color-accent-pale)] hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)]">Browse properties</Link>
        </main>
      </div>
    )
  }

  const whatsappUrl = `https://wa.me/${property.agent.whatsappNumber}?text=${encodeURIComponent(`Hello, I'm interested in ${property.isDemo ? 'the demo listing' : 'the listing'} ${property.name}.`)}`

  return (
    <div className="min-h-screen bg-[var(--agency-color-ink)] text-[var(--agency-color-text)]">
      <Navbar />
      <main className="property-detail-page relative isolate overflow-hidden px-5 pb-24 pt-32 sm:px-8 lg:px-12 lg:pt-40">
        <div className="mx-auto max-w-[1440px]">
          <Link to="/properties" className="mb-8 inline-flex text-[10px] uppercase tracking-[0.18em] text-[var(--agency-color-accent-light)] hover:text-white">← All properties</Link>

          <div className="grid gap-10 lg:grid-cols-[1.35fr_0.65fr] lg:gap-16">
            <section aria-label={`${property.name} image gallery`}>
              <div className="property-gallery__stage relative aspect-[3/2] overflow-hidden bg-white/5">
                <PropertyPhoto
                  image={activeImage}
                  propertyName={property.name}
                  propertySlug={property.slug}
                  propertyType={property.type}
                  neighborhood={property.neighborhood}
                  location={property.location}
                  imageWidth={1400}
                  sizes="(min-width: 1024px) 65vw, 100vw"
                  className="h-full w-full object-cover transition duration-700"
                  fallbackClassName="property-photo-placeholder"
                  isDemo={property.isDemo}
                />
                {!property.isDemo && property.images.length > 1 && (
                  <div className="absolute inset-x-4 top-1/2 flex -translate-y-1/2 justify-between">
                    <button type="button" aria-label="Previous image" onClick={() => setSelectedImage((index) => (index - 1 + property.images.length) % property.images.length)} className="grid size-11 place-items-center rounded-full bg-[var(--agency-color-ink)]/75 text-xl hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)]">‹</button>
                    <button type="button" aria-label="Next image" onClick={() => setSelectedImage((index) => (index + 1) % property.images.length)} className="grid size-11 place-items-center rounded-full bg-[var(--agency-color-ink)]/75 text-xl hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)]">›</button>
                  </div>
                )}
              </div>
              {property.images.length > 1 && (
                <div className="mt-3 grid grid-cols-3 gap-3">
                  {property.images.map((image, index) => (
                    <button type="button" key={image.src} onClick={() => setSelectedImage(index)} aria-label={`Show image ${index + 1}`} aria-pressed={activeImageIndex === index} className={`relative aspect-[3/2] overflow-hidden border-2 ${activeImageIndex === index ? 'border-[var(--agency-color-accent)]' : 'border-transparent'}`}>
                      <PropertyPhoto
                        image={image}
                        propertyName={property.name}
                        propertySlug={property.slug}
                        propertyType={property.type}
                        neighborhood={property.neighborhood}
                        location={property.location}
                        imageWidth={480}
                        sizes="(min-width: 1024px) 15vw, 30vw"
                        className="h-full w-full object-cover"
                        fallbackClassName="property-photo-placeholder"
                        isDemo={property.isDemo}
                      />
                    </button>
                  ))}
                </div>
              )}
              {property.isDemo && activeImageCredit && hasActiveImageCredit && (
                <p className="mt-3 text-xs text-white/55">
                  Photo by {activeImageCredit.photographer} · {activeImageCredit.license}
                </p>
              )}
            </section>

            <section className="property-detail__summary">
              <div className="flex flex-wrap gap-2">
                {property.isDemo && <span className="border border-[var(--agency-color-accent)]/55 px-3 py-2 text-[9px] uppercase tracking-[0.17em] text-[var(--agency-color-accent-light)]">Demo listing</span>}
                <span className="border border-white/15 px-3 py-2 text-[9px] uppercase tracking-[0.14em] text-white/70">{property.availability}</span>
                <span className="border border-white/15 px-3 py-2 text-[9px] uppercase tracking-[0.14em] text-white/70">For {property.transactionType.toLowerCase()}</span>
              </div>
              <h1 className="mt-6 font-serif-display text-5xl leading-[1.02] tracking-[-0.04em] sm:text-6xl">{property.name}</h1>
              <p className="mt-4 text-sm uppercase tracking-[0.15em] text-white/55">{property.neighborhood}, {property.location}</p>
              <p className="mt-7 font-serif-display text-3xl text-[var(--agency-color-accent-light)]">{formatPropertyPrice(property)}</p>

              <dl className="property-detail__facts mt-8 grid grid-cols-3 border-y border-white/12 py-5">
                <div><dt className="text-[9px] uppercase tracking-[0.16em] text-white/45">Bedrooms</dt><dd className="mt-2 text-lg">{property.bedrooms}</dd></div>
                <div><dt className="text-[9px] uppercase tracking-[0.16em] text-white/45">Bathrooms</dt><dd className="mt-2 text-lg">{property.bathrooms}</dd></div>
                <div><dt className="text-[9px] uppercase tracking-[0.16em] text-white/45">Interior</dt><dd className="mt-2 text-lg">{formatPropertyArea(property.areaSqFt)}</dd></div>
              </dl>

              <p className="mt-8 text-sm leading-7 text-white/62">{property.description}{property.isDemo ? ' This listing is for demonstration purposes only.' : ''}</p>

              <div className="mt-8 grid gap-7 sm:grid-cols-2">
                <div>
                  <h2 className="text-[10px] uppercase tracking-[0.18em] text-[var(--agency-color-accent)]">Features</h2>
                  <ul className="mt-4 space-y-3 text-sm text-white/65">{property.features.map((feature) => <li key={feature}>— {feature}</li>)}</ul>
                </div>
                <div>
                  <h2 className="text-[10px] uppercase tracking-[0.18em] text-[var(--agency-color-accent)]">Amenities</h2>
                  <ul className="mt-4 space-y-3 text-sm text-white/65">{property.amenities.map((amenity) => <li key={amenity}>— {amenity}</li>)}</ul>
                </div>
              </div>

              <div className="property-agent-panel mt-9 border border-white/12 p-5">
                <p className="text-[9px] uppercase tracking-[0.18em] text-[var(--agency-color-accent)]">{property.isDemo ? 'Demo agent' : 'Listing agent'}</p>
                <h2 className="mt-3 font-serif-display text-2xl">{property.agent.name}</h2>
                <p className="mt-1 text-xs text-white/50">{property.agent.role}</p>
                <a href={`mailto:${property.agent.email}`} className="mt-4 block text-sm text-white/75 hover:text-[var(--agency-color-accent-light)]">{property.agent.email}</a>
                <a href={`tel:${property.agent.phone.replace(/[^\d+]/g, '')}`} className="mt-2 block text-sm text-white/75 hover:text-[var(--agency-color-accent-light)]">{property.agent.phone}</a>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <a href={whatsappUrl} target="_blank" rel="noreferrer" className="bg-[var(--agency-color-accent)] px-4 py-3 text-center text-[10px] font-bold uppercase tracking-[0.13em] text-[var(--agency-color-ink)] hover:bg-[var(--agency-color-accent-hover)]">WhatsApp{property.isDemo ? ' · Demo' : ''}</a>
                  <a href="#viewing" className="border border-white/20 px-4 py-3 text-center text-[10px] uppercase tracking-[0.13em] hover:border-[var(--agency-color-accent)] hover:text-[var(--agency-color-accent-light)]">Schedule a viewing</a>
                </div>
              </div>
            </section>
          </div>

          <section id="viewing" className="property-viewing-panel mt-24 grid gap-12 border-t border-white/12 pt-12 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[var(--agency-color-accent)]">Viewing request{property.isDemo ? ' · Demo' : ''}</p>
              <h2 className="mt-4 font-serif-display text-4xl">Arrange a visit.</h2>
              <p className="mt-4 max-w-md text-sm leading-7 text-white/55">
                Request a viewing for {property.name}. {isDemoMode() ? 'Demo mode is active; this form will not send or save your enquiry.' : 'An agency team member will follow up to confirm your request.'}
              </p>
            </div>
            <form noValidate onSubmit={handleViewingSubmit} className="grid gap-5 sm:grid-cols-2">
              {submissionMode === 'demo' && <p role="status" className="sm:col-span-2 border border-[var(--agency-color-accent)]/35 bg-[var(--agency-color-accent)]/5 p-4 text-sm text-[var(--agency-color-accent-pale)]">Demo mode: enquiry not sent</p>}
              {submissionMode === 'stored' && <p role="status" className="sm:col-span-2 border border-[var(--agency-color-accent)]/35 bg-[var(--agency-color-accent)]/5 p-4 text-sm text-[var(--agency-color-accent-pale)]">Your request was recorded. An agency team member will follow up to confirm.</p>}
              {submissionError && <p role="alert" className="sm:col-span-2 text-sm text-red-300">{submissionError}</p>}
              <FormField id="viewing-name" label="Your name" name="name" error={fieldErrors.name} />
              <FormField id="viewing-email" label="Email address" name="email" type="email" error={fieldErrors.email} />
              <FormField id="viewing-phone" label="Phone number" name="phone" type="tel" placeholder="09XXXXXXXX or +2519XXXXXXXX" error={fieldErrors.phone} />
              <FormField id="viewing-date" label="Preferred date" name="date" type="date" min={getAgencyToday()} error={fieldErrors.date} />
              <label htmlFor="viewing-time" className="grid gap-2 text-[10px] uppercase tracking-[0.15em] text-white/55">
                Preferred time
                <select id="viewing-time" name="time" defaultValue="" className="h-12 border border-white/15 bg-[var(--agency-color-panel)] px-3 text-sm normal-case tracking-normal text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--agency-color-accent)]">
                  <option value="" disabled>Select a time</option>
                  <option>Morning</option><option>Afternoon</option><option>Evening</option>
                </select>
                {fieldErrors.time && <span className="text-xs normal-case tracking-normal text-red-300">{fieldErrors.time}</span>}
              </label>
              <label htmlFor="viewing-message" className="grid gap-2 text-[10px] uppercase tracking-[0.15em] text-white/55 sm:col-span-2">
                Message <span className="normal-case tracking-normal text-white/35">Optional</span>
                <textarea id="viewing-message" name="message" rows={4} className="border border-white/15 bg-[var(--agency-color-panel)] px-3 py-3 text-sm normal-case tracking-normal text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--agency-color-accent)]" />
                {fieldErrors.message && <span className="text-xs normal-case tracking-normal text-red-300">{fieldErrors.message}</span>}
              </label>
              <button type="submit" disabled={submitting} className="bg-[var(--agency-color-accent)] px-6 py-4 text-xs font-bold uppercase tracking-[0.16em] text-[var(--agency-color-ink)] hover:bg-[var(--agency-color-accent-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--agency-color-accent)] disabled:cursor-wait disabled:opacity-60 sm:col-span-2">{submitting ? 'Sending request…' : 'Request a viewing'}</button>
            </form>
          </section>

          {relatedProperties.length > 0 && (
            <section className="mt-24 border-t border-white/12 pt-12">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[var(--agency-color-accent)]">Continue exploring{property.isDemo ? ' · Demo' : ''}</p>
              <h2 className="mt-4 font-serif-display text-4xl">Related residences.</h2>
              <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {relatedProperties.map((related) => <PropertyCard key={related.id} property={related} />)}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  )
}

function FormField({
  id,
  label,
  name,
  type = 'text',
  min,
  placeholder,
  error,
}: {
  id: string
  label: string
  name: string
  type?: string
  min?: string
  placeholder?: string
  error?: string
}) {
  return (
    <label htmlFor={id} className="grid gap-2 text-[10px] uppercase tracking-[0.15em] text-white/55">
      {label}
      <input id={id} name={name} type={type} min={min} placeholder={placeholder} className="h-12 border border-white/15 bg-[var(--agency-color-panel)] px-3 text-sm normal-case tracking-normal text-white placeholder:text-white/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--agency-color-accent)]" />
      {error && <span className="text-xs normal-case tracking-normal text-red-300">{error}</span>}
    </label>
  )
}
