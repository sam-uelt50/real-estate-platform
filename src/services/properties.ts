import { getSupabaseClient } from '../lib/supabase/client'
import type { Database } from '../types/database'
import { agencyConfig } from '../config/agency.config'

export type PropertyType = 'Apartment' | 'House' | 'Villa' | 'Penthouse'
export type TransactionType = 'Sale' | 'Rent'
export type Availability = 'Available' | 'Coming soon' | 'Under offer' | 'Rented'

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
  images: { src: string; alt: string }[]
  agent: {
    name: string
    role: string
    email: string
    phone: string
    whatsappNumber: string
  }
}

export interface DashboardProperty extends Property {
  isPublished: boolean
  updatedAt: string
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

const demoAgent = {
  name: agencyConfig.contact.name,
  role: agencyConfig.contact.role,
  email: agencyConfig.contact.email,
  phone: agencyConfig.contact.phone,
  whatsappNumber: agencyConfig.contact.whatsappNumber,
}

export const demoProperties: Property[] = [
  {
    id: 'glass-pavilion',
    isDemo: true,
    slug: 'glass-pavilion',
    name: 'The Glass Pavilion',
    location: 'Bayside',
    neighborhood: 'Harbor District',
    type: 'Villa',
    transactionType: 'Sale',
    availability: 'Available',
    price: 1850000,
    bedrooms: 4,
    bathrooms: 3,
    areaSqFt: 3280,
    description: 'A light-filled demo residence with broad glazing, layered living spaces, and a quiet connection to its coastal setting.',
    features: ['Floor-to-ceiling glazing', 'Private garden', 'Open-plan kitchen', 'Covered terrace'],
    amenities: ['Sea views', 'Off-street parking', 'Energy-efficient heating'],
    images: [
      { src: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1800&q=85', alt: 'Glass pavilion exterior in a landscaped setting' },
      { src: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1800&q=85', alt: 'Warm, open-plan living room with garden views' },
      { src: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1800&q=85', alt: 'Modern architectural exterior at dusk' },
    ],
    agent: demoAgent,
  },
  {
    id: 'casa-dellora',
    isDemo: true,
    slug: 'casa-dellora',
    name: 'Casa dell’Ora',
    location: 'Old Town',
    neighborhood: 'Old Town',
    type: 'Apartment',
    transactionType: 'Sale',
    availability: 'Under offer',
    price: 925000,
    bedrooms: 2,
    bathrooms: 2,
    areaSqFt: 1460,
    description: 'A considered demo apartment pairing original proportions with a calm contemporary interior near the historic quarter.',
    features: ['Restored timber floors', 'Tall sash windows', 'Separate dining room'],
    amenities: ['Lift access', 'Residents’ courtyard', 'Walkable town centre'],
    images: [
      { src: 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1800&q=85', alt: 'Elegant apartment living space with natural light' },
      { src: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1800&q=85', alt: 'Contemporary home exterior among mature trees' },
      { src: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1800&q=85', alt: 'Refined living area in a demo residence' },
    ],
    agent: demoAgent,
  },
  {
    id: 'cedar-house',
    isDemo: true,
    slug: 'cedar-house',
    name: 'Cedar House',
    location: 'North Hills',
    neighborhood: 'North Hills',
    type: 'House',
    transactionType: 'Sale',
    availability: 'Coming soon',
    price: 1420000,
    bedrooms: 3,
    bathrooms: 2,
    areaSqFt: 2510,
    description: 'A low-profile demo home set among mature trees, with generous communal spaces and a sheltered outdoor room.',
    features: ['Cedar-clad exterior', 'Wood-burning fireplace', 'Garden studio'],
    amenities: ['Private driveway', 'Established garden', 'Storage room'],
    images: [
      { src: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1800&q=85', alt: 'Contemporary cedar-toned house framed by greenery' },
      { src: 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1800&q=85', alt: 'Quiet interior with warm natural materials' },
      { src: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1800&q=85', alt: 'Architectural residence surrounded by trees' },
    ],
    agent: demoAgent,
  },
  {
    id: 'skyline-residence',
    isDemo: true,
    slug: 'skyline-residence',
    name: 'Skyline Residence',
    location: 'Bayside',
    neighborhood: 'Harbor District',
    type: 'Penthouse',
    transactionType: 'Rent',
    availability: 'Available',
    price: 7200,
    bedrooms: 3,
    bathrooms: 2,
    areaSqFt: 1980,
    description: 'An illustrative penthouse with an expansive terrace, open city views, and a flexible layout for modern living.',
    features: ['Private roof terrace', 'Panoramic windows', 'Integrated appliances'],
    amenities: ['Concierge desk', 'Secure parking', 'Fitness room'],
    images: [
      { src: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1800&q=85', alt: 'Modern penthouse with expansive windows' },
      { src: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1800&q=85', alt: 'Bright open-plan penthouse interior' },
      { src: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1800&q=85', alt: 'Contemporary city residence exterior' },
    ],
    agent: demoAgent,
  },
  {
    id: 'willow-cottage',
    isDemo: true,
    slug: 'willow-cottage',
    name: 'Willow Cottage',
    location: 'North Hills',
    neighborhood: 'North Hills',
    type: 'House',
    transactionType: 'Rent',
    availability: 'Rented',
    price: 3850,
    bedrooms: 2,
    bathrooms: 1,
    areaSqFt: 1320,
    description: 'A characterful demo cottage with a private garden and a thoughtful blend of original details and modern comfort.',
    features: ['Private garden', 'Original stone fireplace', 'Garden-facing kitchen'],
    amenities: ['On-street parking', 'Bike storage', 'Nearby green space'],
    images: [
      { src: 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1800&q=85', alt: 'Cottage living room with natural textures' },
      { src: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1800&q=85', alt: 'Welcoming home with a landscaped garden' },
      { src: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1800&q=85', alt: 'Comfortable cottage interior with soft light' },
    ],
    agent: demoAgent,
  },
  {
    id: 'atelier-loft',
    isDemo: true,
    slug: 'atelier-loft',
    name: 'The Atelier Loft',
    location: 'Old Town',
    neighborhood: 'Old Town',
    type: 'Apartment',
    transactionType: 'Rent',
    availability: 'Available',
    price: 4600,
    bedrooms: 1,
    bathrooms: 1,
    areaSqFt: 980,
    description: 'A bright loft-style demo home with generous ceiling height and an adaptable space for living and working.',
    features: ['Double-height living area', 'Exposed beams', 'Dedicated work nook'],
    amenities: ['Secure entry', 'Lift access', 'Shared roof garden'],
    images: [
      { src: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1800&q=85', alt: 'Loft living area with warm finishes' },
      { src: 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1800&q=85', alt: 'Well-lit contemporary apartment interior' },
      { src: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1800&q=85', alt: 'Modern residence seen from the garden' },
    ],
    agent: demoAgent,
  },
  {
    id: 'mariner-villa',
    isDemo: true,
    slug: 'mariner-villa',
    name: 'Mariner Villa',
    location: 'Bayside',
    neighborhood: 'Harbor District',
    type: 'Villa',
    transactionType: 'Sale',
    availability: 'Available',
    price: 2350000,
    bedrooms: 5,
    bathrooms: 4,
    areaSqFt: 3860,
    description: 'A spacious demo villa designed around its sheltered courtyard, with flexible guest accommodation and generous entertaining areas.',
    features: ['Courtyard pool', 'Guest suite', 'Outdoor dining area'],
    amenities: ['Gated entry', 'Double garage', 'Coastal path nearby'],
    images: [
      { src: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1800&q=85', alt: 'Contemporary villa with private outdoor space' },
      { src: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1800&q=85', alt: 'Spacious architectural home beside greenery' },
      { src: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1800&q=85', alt: 'Warm living room in an illustrative villa' },
    ],
    agent: demoAgent,
  },
  {
    id: 'garden-flat',
    isDemo: true,
    slug: 'garden-flat',
    name: 'Garden Court Flat',
    location: 'Old Town',
    neighborhood: 'Old Town',
    type: 'Apartment',
    transactionType: 'Sale',
    availability: 'Available',
    price: 675000,
    bedrooms: 2,
    bathrooms: 1,
    areaSqFt: 1160,
    description: 'A ground-floor demo apartment opening to a shared garden, with an efficient plan and a calm residential outlook.',
    features: ['Garden access', 'Separate utility room', 'Recently refreshed interior'],
    amenities: ['Secure entry', 'Cycle storage', 'Local shops nearby'],
    images: [
      { src: 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1800&q=85', alt: 'Light-filled apartment with garden access' },
      { src: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1800&q=85', alt: 'Quiet, modern apartment living space' },
      { src: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1800&q=85', alt: 'Apartment exterior among trees' },
    ],
    agent: demoAgent,
  },
]

type PropertyWithImages = Database['public']['Tables']['properties']['Row'] & {
  property_images: Database['public']['Tables']['property_images']['Row'][]
}

const propertySelect = '*, property_images(*)'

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

export async function getAgencyProperties(agencyId: string): Promise<DashboardProperty[]> {
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase must be configured to access the agency dashboard.')

  const { data, error } = await client
    .from('properties')
    .select(propertySelect)
    .eq('agency_id', agencyId)
    .order('updated_at', { ascending: false })

  if (error) throw new Error(`Could not load agency properties: ${error.message}`)
  return data.map((row) => ({
    ...mapDatabaseProperty(row),
    isPublished: row.is_published,
    updatedAt: row.updated_at,
  }))
}

export async function submitViewingRequest(input: ViewingRequestInput): Promise<'demo' | 'stored'> {
  const client = getSupabaseClient()
  if (!client) return 'demo'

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
  const client = getSupabaseClient()
  if (!client) return demoProperties

  const { data, error } = await client
    .from('properties')
    .select(propertySelect)
    .eq('is_published', true)
    .order('created_at', { ascending: false })

  if (error) throw new Error(`Could not load properties: ${error.message}`)
  return data.map(mapDatabaseProperty)
}

export async function getPropertyBySlug(slug: string): Promise<Property | undefined> {
  const client = getSupabaseClient()
  if (!client) return demoProperties.find((property) => property.slug === slug)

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
  const client = getSupabaseClient()
  if (!client) {
    return demoProperties
      .filter((candidate) => candidate.id !== property.id && candidate.type === property.type)
      .slice(0, limit)
  }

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
    style: 'currency',
    currency: agencyConfig.currency,
    maximumFractionDigits: 0,
  }).format(property.price)

  return property.transactionType === 'Rent' ? `${formatted} / month` : formatted
}
