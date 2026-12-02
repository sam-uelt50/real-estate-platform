type Relationship = {
  foreignKeyName: string
  columns: string[]
  isOneToOne: boolean
  referencedRelation: string
  referencedColumns: string[]
}

type Table<Row, Insert, Update, Relationships extends Relationship[] = []> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: Relationships
}

type AgencyRow = {
  id: string
  name: string
  slug: string
  created_at: string
}

type ProfileRow = {
  id: string
  full_name: string
  created_at: string
  updated_at: string
}

type AgencyMemberRow = {
  id: string
  agency_id: string
  user_id: string
  role: 'admin' | 'agent'
  created_at: string
}

type PropertyRow = {
  id: string
  agency_id: string
  slug: string
  title: string
  location: string
  neighborhood: string
  property_type: 'Apartment' | 'House' | 'Villa' | 'Penthouse'
  transaction_type: 'Sale' | 'Rent'
  availability: 'Available' | 'Coming soon' | 'Under offer' | 'Rented'
  price: number
  bedrooms: number
  bathrooms: number
  area_sq_ft: number
  description: string
  features: string[]
  amenities: string[]
  agent_name: string
  agent_role: string
  agent_email: string
  agent_phone: string
  agent_whatsapp_number: string
  is_published: boolean
  created_at: string
  updated_at: string
}

type PropertyImageRow = {
  id: string
  agency_id: string
  property_id: string
  image_url: string
  alt_text: string
  sort_order: number
  created_at: string
}

type LeadRow = {
  id: string
  agency_id: string
  property_id: string | null
  name: string
  email: string
  phone: string
  message: string
  status: 'New' | 'Contacted' | 'Qualified' | 'Viewing Scheduled' | 'Negotiation' | 'Converted' | 'Lost'
  created_at: string
}

type ViewingAppointmentRow = {
  id: string
  agency_id: string
  lead_id: string
  property_id: string
  requested_for: string
  preferred_time: 'Morning' | 'Afternoon' | 'Evening'
  status: 'Requested' | 'Confirmed' | 'Cancelled' | 'Completed'
  created_at: string
}

type LeadNoteRow = {
  id: string
  agency_id: string
  lead_id: string
  author_id: string
  body: string
  created_at: string
}

export interface Database {
  public: {
    Tables: {
      agencies: Table<
        AgencyRow,
        Omit<AgencyRow, 'id' | 'created_at'> & Partial<Pick<AgencyRow, 'id' | 'created_at'>>,
        Partial<AgencyRow>
      >
      profiles: Table<
        ProfileRow,
        Omit<ProfileRow, 'created_at' | 'updated_at'> & Partial<Pick<ProfileRow, 'created_at' | 'updated_at'>>,
        Partial<ProfileRow>
      >
      agency_members: Table<
        AgencyMemberRow,
        Omit<AgencyMemberRow, 'id' | 'created_at'> & Partial<Pick<AgencyMemberRow, 'id' | 'created_at'>>,
        Partial<AgencyMemberRow>,
        [
          {
            foreignKeyName: 'agency_members_agency_id_fkey'
            columns: ['agency_id']
            isOneToOne: false
            referencedRelation: 'agencies'
            referencedColumns: ['id']
          },
        ]
      >
      deployment_settings: Table<
        { singleton: boolean; agency_id: string; created_at: string },
        { singleton?: boolean; agency_id: string; created_at?: string },
        Partial<{ singleton: boolean; agency_id: string; created_at: string }>,
        [
          {
            foreignKeyName: 'deployment_settings_agency_id_fkey'
            columns: ['agency_id']
            isOneToOne: false
            referencedRelation: 'agencies'
            referencedColumns: ['id']
          },
        ]
      >
      properties: Table<
        PropertyRow,
        Omit<PropertyRow, 'id' | 'created_at' | 'updated_at'> & Partial<Pick<PropertyRow, 'id' | 'created_at' | 'updated_at'>>,
        Partial<PropertyRow>,
        [
          {
            foreignKeyName: 'properties_agency_id_fkey'
            columns: ['agency_id']
            isOneToOne: false
            referencedRelation: 'agencies'
            referencedColumns: ['id']
          },
        ]
      >
      property_images: Table<
        PropertyImageRow,
        Omit<PropertyImageRow, 'id' | 'created_at'> & Partial<Pick<PropertyImageRow, 'id' | 'created_at'>>,
        Partial<PropertyImageRow>,
        [
          {
            foreignKeyName: 'property_images_property_agency_fkey'
            columns: ['property_id', 'agency_id']
            isOneToOne: false
            referencedRelation: 'properties'
            referencedColumns: ['id', 'agency_id']
          },
        ]
      >
      leads: Table<
        LeadRow,
        Omit<LeadRow, 'id' | 'created_at' | 'status'> & Partial<Pick<LeadRow, 'id' | 'created_at' | 'status'>>,
        Partial<LeadRow>,
        [
          {
            foreignKeyName: 'leads_property_agency_fkey'
            columns: ['property_id', 'agency_id']
            isOneToOne: false
            referencedRelation: 'properties'
            referencedColumns: ['id', 'agency_id']
          },
        ]
      >
      viewing_appointments: Table<
        ViewingAppointmentRow,
        Omit<ViewingAppointmentRow, 'id' | 'created_at' | 'status'> & Partial<Pick<ViewingAppointmentRow, 'id' | 'created_at' | 'status'>>,
        Partial<ViewingAppointmentRow>,
        [
          {
            foreignKeyName: 'viewing_appointments_lead_agency_fkey'
            columns: ['lead_id', 'agency_id']
            isOneToOne: false
            referencedRelation: 'leads'
            referencedColumns: ['id', 'agency_id']
          },
          {
            foreignKeyName: 'viewing_appointments_property_agency_fkey'
            columns: ['property_id', 'agency_id']
            isOneToOne: false
            referencedRelation: 'properties'
            referencedColumns: ['id', 'agency_id']
          },
        ]
      >
      lead_notes: Table<
        LeadNoteRow,
        Omit<LeadNoteRow, 'id' | 'created_at' | 'author_id'> & Partial<Pick<LeadNoteRow, 'id' | 'created_at' | 'author_id'>>,
        Partial<LeadNoteRow>,
        [
          {
            foreignKeyName: 'lead_notes_lead_agency_fkey'
            columns: ['lead_id', 'agency_id']
            isOneToOne: false
            referencedRelation: 'leads'
            referencedColumns: ['id', 'agency_id']
          },
        ]
      >
    }
    Views: { [_ in never]: never }
    Functions: {
      current_deployment_agency_id: { Args: Record<PropertyKey, never>; Returns: string | null }
      is_agency_member: { Args: { target_agency_id: string }; Returns: boolean }
      submit_public_lead: {
        Args: {
          p_property_id: string
          p_name: string
          p_email: string
          p_phone: string
          p_message: string
          p_viewing_date: string
          p_viewing_time: string
        }
        Returns: string
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
