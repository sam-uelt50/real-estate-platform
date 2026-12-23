import { getSupabaseClient } from '../lib/supabase/client'
import type { Database } from '../types/database'
import { agencyConfig } from '../config/agency.config'
import { demoProperties } from '../data/demoProperties'
import { getCanonicalPropertySlug } from '../data/localPropertyImages'
import { isDemoMode } from './demoMode'

export type PropertyType = 'Apartment' | 'House' | 'Villa' | 'Penthouse'
export type TransactionType = 'Sale' | 'Rent'
export type Availability = 'Available' | 'Coming soon' | 'Under offer' | 'Rented'
export type PropertyLoadErrorCategory = 'network' | 'permission' | 'schema' | 'service'

export class PropertyLoadError extends Error {
  readonly category: PropertyLoadErrorCategory

  constructor(category: PropertyLoadErrorCategory) {
    super('Property listings could not be loaded.')
    this.name = 'PropertyLoadError'
    this.category = category
  }
}

export interface PropertyPhotoCredit {
  photographer: string
  license: string
}

export interface PropertyImage {
  src: string
  alt: string
  srcSet?: string
  sizes?: string
  width?: number
  height?: number
  objectPosition?: string
  placeholderColor?: string
  credit?: PropertyPhotoCredit
}

export interface Property {
  id: string
  isDemo: boolean
  slug: string
  name: string
  location: string
  neighborhood: string
  type: PropertyType
  transactionType: TransactionType
  availability: Availability
  price: number
  bedrooms: number
  bathrooms: number
  areaSqFt: number
  description: string
  features: string[]
  amenities: string[]
  images: PropertyImage[]
  agent: {
    name: string
    role: string
    email: string
    phone: string
    whatsappNumber: string
  }
}

export interface DashboardProperty extends Property {
  isPublished: boolean | null
  updatedAt?: string
  source?: 'database' | 'front-end'
}

export type LeadStatus = Database['public']['Tables']['leads']['Row']['status']

export interface AgencyLead {
  id: string
  propertyId: string | null
  name: string
  email: string
  phone: string
  message: string
  status: LeadStatus
  createdAt: string
}

export interface AgencyViewingRequest {
  id: string
  leadId: string
  propertyId: string
  requestedFor: string
  preferredTime: 'Morning' | 'Afternoon' | 'Evening'
  status: 'Requested' | 'Confirmed' | 'Cancelled' | 'Completed'
  createdAt: string
}

export interface LeadNote {
  id: string
  authorId: string
  body: string
  createdAt: string
}

export interface ViewingRequestInput {
  propertyId: string
  name: string
  email: string
  phone: string
  message: string
  date: string
  time: 'Morning' | 'Afternoon' | 'Evening'
}

type PropertyWithImages = Database['public']['Tables']['properties']['Row'] & {
  property_images: Database['public']['Tables']['property_images']['Row'][]
}

const propertySelect = '*, property_images(*)'

export function getPropertyLoadErrorCategory(error: unknown): PropertyLoadErrorCategory {
  if (error instanceof PropertyLoadError) return error.category
  if (error instanceof TypeError) return 'network'
  if (typeof error !== 'object' || error === null) return 'service'

  const fields = error as { code?: unknown; status?: unknown; name?: unknown; message?: unknown }
  const code = typeof fields.code === 'string' ? fields.code : ''
  const status = typeof fields.status === 'number' ? fields.status : undefined
  const name = typeof fields.name === 'string' ? fields.name : ''
  const message = typeof fields.message === 'string' ? fields.message : ''

  if (status === 401 || status === 403 || code === '42501' || code === 'PGRST301') return 'permission'
  if (['42P01', '42703', 'PGRST200', 'PGRST201', 'PGRST204', 'PGRST205', 'PGRST206'].includes(code)) return 'schema'
  if (status === 0 || name === 'FetchError' || /failed to fetch|network error|fetch failed/i.test(message)) return 'network'
  return 'service'
}

function mapDatabaseProperty(row: PropertyWithImages): Property {
  return {
    id: row.id,
    isDemo: false,
    slug: row.slug,
    name: row.title,
    location: row.location,
    neighborhood: row.neighborhood,
    type: row.property_type,
    transactionType: row.transaction_type,
    availability: row.availability,
    price: row.price,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    areaSqFt: row.area_sq_ft,
    description: row.description,
    features: row.features,
    amenities: row.amenities,
    images: [...(row.property_images ?? [])]
      .sort((left, right) => left.sort_order - right.sort_order)
      .map((image) => ({ src: image.image_url, alt: image.alt_text })),
    agent: {
      name: row.agent_name,
      role: row.agent_role,
      email: row.agent_email,
      phone: row.agent_phone,
      whatsappNumber: row.agent_whatsapp_number,
    },
  }
}

// Remove the local collection from this merge once the database is the single source of truth.
export function mergePropertySources(
  databaseProperties: DashboardProperty[],
  localProperties: Property[],
): DashboardProperty[] {
  const merged = new Map<string, DashboardProperty>()

  for (const property of databaseProperties) {
    const key = getCanonicalPropertySlug(property.slug) ?? property.slug
    if (merged.has(key)) continue
    merged.set(key, {
      ...property,
      source: property.isDemo ? 'front-end' : 'database',
    })
  }

  for (const property of localProperties) {
    const key = getCanonicalPropertySlug(property.slug) ?? property.slug
    if (merged.has(key)) continue
    merged.set(key, {
      ...property,
      isPublished: null,
      source: 'front-end',
    })
  }

  return [...merged.values()]
}

export async function getAgencyProperties(agencyId: string): Promise<DashboardProperty[]> {
  if (isDemoMode()) {
    return demoProperties.map((property) => ({
      ...property,
      isPublished: true,
      updatedAt: '2026-12-01T12:00:00.000Z',
    }))
  }

  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase must be configured to access the agency dashboard.')

  const { data, error } = await client
    .from('properties')
    .select(propertySelect)
    .eq('agency_id', agencyId)
    .order('updated_at', { ascending: false })

  if (error) throw new PropertyLoadError(getPropertyLoadErrorCategory(error))
  return data.map((row) => ({
    ...mapDatabaseProperty(row),
    isPublished: row.is_published,
    updatedAt: row.updated_at,
  }))
}

export async function submitViewingRequest(input: ViewingRequestInput): Promise<'demo' | 'stored'> {
  if (isDemoMode()) return 'demo'

  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase must be configured to submit a viewing request.')

  const { data, error } = await client.rpc('submit_public_lead', {
    p_property_id: input.propertyId,
    p_name: input.name,
    p_email: input.email,
    p_phone: input.phone,
    p_message: input.message,
    p_viewing_date: input.date,
    p_viewing_time: input.time,
  })

  if (error) throw new Error(`Could not submit viewing request: ${error.message}`)
  if (!data) throw new Error('The viewing request was not accepted.')
  return 'stored'
}

export async function getAgencyLeads(agencyId: string): Promise<AgencyLead[]> {
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase must be configured to access agency leads.')

  const { data, error } = await client
    .from('leads')
    .select('id, property_id, name, email, phone, message, status, created_at')
    .eq('agency_id', agencyId)
    .order('created_at', { ascending: false })

  if (error) throw new Error(`Could not load agency leads: ${error.message}`)
  return data.map((lead) => ({
    id: lead.id,
    propertyId: lead.property_id,
    name: lead.name,
    email: lead.email,
    phone: lead.phone,
    message: lead.message,
    status: lead.status,
    createdAt: lead.created_at,
  }))
}

export async function getAgencyViewingRequests(agencyId: string): Promise<AgencyViewingRequest[]> {
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase must be configured to access viewing requests.')

  const { data, error } = await client
    .from('viewing_appointments')
    .select('id, lead_id, property_id, requested_for, preferred_time, status, created_at')
    .eq('agency_id', agencyId)
    .order('requested_for', { ascending: true })

  if (error) throw new Error(`Could not load viewing requests: ${error.message}`)
  return data.map((request) => ({
    id: request.id,
    leadId: request.lead_id,
    propertyId: request.property_id,
    requestedFor: request.requested_for,
    preferredTime: request.preferred_time,
    status: request.status,
    createdAt: request.created_at,
  }))
}

export async function updateLeadStatus(agencyId: string, leadId: string, status: LeadStatus): Promise<void> {
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase must be configured to update leads.')

  const { data, error } = await client
    .from('leads')
    .update({ status })
    .eq('id', leadId)
    .eq('agency_id', agencyId)
    .select('id')
    .maybeSingle()

  if (error) throw new Error(`Could not update lead status: ${error.message}`)
  if (!data) throw new Error('The lead was not found or you do not have permission to update it.')
}

export async function getLeadNotes(agencyId: string, leadId: string): Promise<LeadNote[]> {
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase must be configured to read lead notes.')

  const { data, error } = await client
    .from('lead_notes')
    .select('id, author_id, body, created_at')
    .eq('agency_id', agencyId)
    .eq('lead_id', leadId)
    .order('created_at', { ascending: true })

  if (error) throw new Error(`Could not load lead notes: ${error.message}`)
  return data.map((note) => ({
    id: note.id,
    authorId: note.author_id,
    body: note.body,
    createdAt: note.created_at,
  }))
}

export async function addLeadNote(agencyId: string, leadId: string, body: string): Promise<LeadNote> {
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase must be configured to add lead notes.')

  const { data, error } = await client
    .from('lead_notes')
    .insert({ agency_id: agencyId, lead_id: leadId, body })
    .select('id, author_id, body, created_at')
    .single()

  if (error) throw new Error(`Could not add lead note: ${error.message}`)
  return {
    id: data.id,
    authorId: data.author_id,
    body: data.body,
    createdAt: data.created_at,
  }
}

export async function getProperties(): Promise<Property[]> {
  if (isDemoMode()) return demoProperties

  const client = getSupabaseClient()
  if (!client) throw new PropertyLoadError('service')

  try {
    const { data, error } = await client
      .from('properties')
      .select(propertySelect)
      .eq('is_published', true)
      .order('created_at', { ascending: false })

    if (error) throw new PropertyLoadError(getPropertyLoadErrorCategory(error))
    return data.map(mapDatabaseProperty)
  } catch (error) {
    if (error instanceof PropertyLoadError) throw error
    throw new PropertyLoadError(getPropertyLoadErrorCategory(error))
  }
}

export async function getPropertyBySlug(slug: string): Promise<Property | undefined> {
  if (isDemoMode()) return demoProperties.find((property) => property.slug === slug)

  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase must be configured to access properties.')

  const { data, error } = await client
    .from('properties')
    .select(propertySelect)
    .eq('slug', slug)
    .eq('is_published', true)
    .maybeSingle()

  if (error) throw new Error(`Could not load property: ${error.message}`)
  return data ? mapDatabaseProperty(data) : undefined
}

export async function getRelatedProperties(property: Property, limit = 3): Promise<Property[]> {
  if (isDemoMode()) {
    return demoProperties
      .filter((candidate) => candidate.id !== property.id && candidate.type === property.type)
      .slice(0, limit)
  }

  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase must be configured to access related properties.')

  const { data, error } = await client
    .from('properties')
    .select(propertySelect)
    .eq('is_published', true)
    .eq('property_type', property.type)
    .eq('transaction_type', property.transactionType)
    .neq('id', property.id)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw new Error(`Could not load related properties: ${error.message}`)
  return data.map(mapDatabaseProperty)
}

export function formatPropertyPrice(property: Property): string {
  const formatted = new Intl.NumberFormat(agencyConfig.locale, {
    maximumFractionDigits: 0,
  }).format(property.price)

  const price = `${agencyConfig.currency} ${formatted}`
  return property.transactionType === 'Rent' ? `${price} / month` : price
}

export function formatPropertyArea(areaSqFt: number): string {
  const areaSquareMetres = Math.round(areaSqFt / 10.7639)
  return `${new Intl.NumberFormat(agencyConfig.locale, { maximumFractionDigits: 0 }).format(areaSquareMetres)} m2`
}

export function getOptimizedPropertyImageSrc(src: string, width: number): string {
  const objectPath = '/storage/v1/object/public/'
  const pathIndex = src.indexOf(objectPath)
  if (pathIndex < 0) return src

  const transformed = `${src.slice(0, pathIndex)}/storage/v1/render/image/public/${src.slice(pathIndex + objectPath.length)}`
  const separator = transformed.includes('?') ? '&' : '?'
  return `${transformed}${separator}width=${width}&quality=75&format=webp`
}
