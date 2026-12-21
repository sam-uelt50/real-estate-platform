import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { z } from 'zod'
import { agencyConfig } from '../config/agency.config'
import {
  addLeadNote,
  getAgencyLeads,
  getAgencyViewingRequests,
  getLeadNotes,
  updateLeadStatus,
  type AgencyLead,
  type AgencyViewingRequest,
  type DashboardProperty,
  type LeadNote,
  type LeadStatus,
} from '../services/properties'

const leadStatuses: LeadStatus[] = ['New', 'Contacted', 'Qualified', 'Viewing Scheduled', 'Negotiation', 'Converted', 'Lost']
const noteSchema = z.string().trim().min(1, 'Enter a note.').max(2000, 'Notes must be 2000 characters or fewer.')

function formatViewingDate(date: string) {
  return new Intl.DateTimeFormat(agencyConfig.locale, {
    dateStyle: 'medium',
    timeZone: agencyConfig.timeZone,
  }).format(new Date(`${date}T00:00:00Z`))
}

interface LeadData {
  agencyId: string
  leads: AgencyLead[]
  viewings: AgencyViewingRequest[]
}

export function LeadManagement({
  agencyId,
  userId,
  properties,
  onLeadsLoaded,
}: {
  agencyId: string
  userId: string
  properties: DashboardProperty[]
  onLeadsLoaded: (leads: AgencyLead[]) => void
}) {
  const [loadResult, setLoadResult] = useState<{ agencyId: string; data?: LeadData; error?: boolean } | null>(null)
  const [retry, setRetry] = useState(0)
  const [updatingLeadId, setUpdatingLeadId] = useState<string | null>(null)
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null)
  const [notesResult, setNotesResult] = useState<{ leadId: string; notes?: LeadNote[]; error?: boolean } | null>(null)
  const [notesRetry, setNotesRetry] = useState(0)
  const [noteError, setNoteError] = useState('')
  const [statusError, setStatusError] = useState('')
  const [savingNote, setSavingNote] = useState(false)

  useEffect(() => {
    let active = true
    void Promise.all([getAgencyLeads(agencyId), getAgencyViewingRequests(agencyId)])
      .then(([leads, viewings]) => {
        if (active) {
          setLoadResult({ agencyId, data: { agencyId, leads, viewings } })
          onLeadsLoaded(leads)
        }
      })
      .catch(() => {
        if (active) setLoadResult({ agencyId, error: true })
      })

    return () => {
      active = false
    }
  }, [agencyId, onLeadsLoaded, retry])

  useEffect(() => {
    if (!selectedLeadId) return
    let active = true
    void getLeadNotes(agencyId, selectedLeadId)
      .then((notes) => {
        if (active) setNotesResult({ leadId: selectedLeadId, notes })
      })
      .catch(() => {
        if (active) setNotesResult({ leadId: selectedLeadId, error: true })
      })

    return () => {
      active = false
    }
  }, [agencyId, selectedLeadId, notesRetry])

  const loading = loadResult?.agencyId !== agencyId
  const error = !loading && loadResult?.error === true
  const data = !loading && !error ? loadResult?.data : undefined
  const propertyNames = useMemo(
    () => new Map(properties.map((property) => [property.id, property.name])),
    [properties],
  )

  async function handleStatusChange(lead: AgencyLead, status: LeadStatus) {
    setStatusError('')
    setUpdatingLeadId(lead.id)
    try {
      await updateLeadStatus(agencyId, lead.id, status)
      setLoadResult((current) => {
        if (current?.agencyId !== agencyId || !current.data) return current
        return {
          ...current,
          data: {
            ...current.data,
            leads: current.data.leads.map((item) => item.id === lead.id ? { ...item, status } : item),
          },
        }
      })
    } catch {
      setStatusError(`The status for ${lead.name} could not be updated. Please retry.`)
    } finally {
      setUpdatingLeadId(null)
    }
  }

  async function handleNoteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedLeadId) return
    const form = event.currentTarget
    const body = noteSchema.safeParse(new FormData(form).get('note'))
    if (!body.success) {
      setNoteError(body.error.issues[0]?.message ?? 'Enter a note.')
      return
    }

    setNoteError('')
    setSavingNote(true)
    try {
      const note = await addLeadNote(agencyId, selectedLeadId, body.data)
      setNotesResult((current) => current?.leadId === selectedLeadId
        ? { leadId: selectedLeadId, notes: [...(current.notes ?? []), note] }
        : current)
      form.reset()
    } catch {
      setNoteError('The note could not be saved. Please try again.')
    } finally {
      setSavingNote(false)
    }
  }

  return (
    <section id="leads" className="mt-16 border-t border-white/10 pt-12">
      <div className="mb-6">
        <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--agency-color-accent)]">Enquiries · Agency only</p>
        <h2 className="mt-3 font-serif-display text-3xl">{agencyConfig.copy.leadManagementHeadline}</h2>
        <p className="mt-2 text-sm text-white/45">{agencyConfig.copy.leadManagementIntroduction}</p>
      </div>

      {statusError && <p role="alert" className="mb-5 text-sm text-red-300">{statusError}</p>}

      {loading ? (
        <div role="status" className="space-y-3">
          <div className="h-24 animate-pulse bg-white/5" />
          <div className="h-24 animate-pulse bg-white/5" />
        </div>
      ) : error ? (
        <div role="alert" className="border border-red-300/25 bg-red-300/5 p-7">
          <h3 className="font-serif-display text-2xl">Agency leads could not be loaded.</h3>
          <p className="mt-3 text-sm text-white/60">Confirm your membership and database access, then try again.</p>
          <button type="button" onClick={() => setRetry((current) => current + 1)} className="mt-5 border border-[var(--agency-color-accent)]/60 px-5 py-3 text-xs uppercase tracking-[0.14em] text-[var(--agency-color-accent-pale)] hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)]">Try again</button>
        </div>
      ) : data?.leads.length === 0 ? (
        <div className="border border-white/10 px-6 py-12 text-center">
          <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--agency-color-accent)]">No enquiries yet</p>
          <p className="mt-3 text-sm text-white/55">New public viewing requests will appear here.</p>
        </div>
      ) : (
        <div className="lead-management-list">
          {data?.leads.map((lead) => {
            const viewings = data.viewings.filter((viewing) => viewing.leadId === lead.id)
            const notesOpen = selectedLeadId === lead.id
            const notesLoading = notesOpen && notesResult?.leadId !== lead.id
            const notesError = notesOpen && !notesLoading && notesResult?.error === true
            const notes = notesOpen && !notesLoading && !notesError ? notesResult?.notes ?? [] : []

            return (
              <article key={lead.id} className="lead-card py-6">
                <div className="grid gap-5 lg:grid-cols-[1fr_auto] lg:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <h3 className="font-serif-display text-2xl">{lead.name}</h3>
                      <span className="text-[9px] uppercase tracking-[0.14em] text-white/40">{new Date(lead.createdAt).toLocaleString()}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="lead-score-badge" aria-label="Lead score unavailable">Score —</span>
                      <span className={`lead-status-badge lead-status-badge--${lead.status.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
                        {lead.status}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/65">
                      <a href={`mailto:${lead.email}`} className="hover:text-[var(--agency-color-accent-light)]">{lead.email}</a>
                      <a href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`} className="hover:text-[var(--agency-color-accent-light)]">{lead.phone}</a>
                    </div>
                    <p className="mt-3 text-xs text-white/45">Property: {lead.propertyId ? propertyNames.get(lead.propertyId) ?? 'Property listing' : 'General enquiry'}</p>
                    {lead.message && <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-white/70">{lead.message}</p>}

                    {viewings.map((viewing) => (
                      <p key={viewing.id} className="mt-4 border-l border-[var(--agency-color-accent)]/55 pl-3 text-xs text-[var(--agency-color-accent-pale)]">
                        Viewing requested: {formatViewingDate(viewing.requestedFor)} · {viewing.preferredTime} · {viewing.status}
                      </p>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 lg:justify-end">
                    <label htmlFor={`lead-status-${lead.id}`} className="sr-only">Status for {lead.name}</label>
                    <select
                      id={`lead-status-${lead.id}`}
                      value={lead.status}
                      disabled={updatingLeadId === lead.id}
                      onChange={(event) => {
                        const selectedStatus = leadStatuses.find((status) => status === event.target.value)
                        if (selectedStatus) void handleStatusChange(lead, selectedStatus)
                      }}
                      className="h-11 border border-white/15 bg-[var(--agency-color-panel)] px-3 text-xs text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--agency-color-accent)] disabled:opacity-50"
                    >
                      {leadStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                    </select>
                    <button
                      type="button"
                      aria-expanded={notesOpen}
                      onClick={() => {
                        setNoteError('')
                        setSelectedLeadId((current) => current === lead.id ? null : lead.id)
                      }}
                      className="h-11 border border-[var(--agency-color-accent)]/55 px-4 text-[9px] uppercase tracking-[0.13em] text-[var(--agency-color-accent-pale)] hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)]"
                    >
                      {notesOpen ? 'Close notes' : 'Team notes'}
                    </button>
                  </div>
                </div>

                {notesOpen && (
                  <div className="mt-6 grid gap-6 border-t border-white/8 pt-5 lg:grid-cols-2">
                    <div>
                      <h4 className="text-[9px] uppercase tracking-[0.17em] text-[var(--agency-color-accent)]">Private notes</h4>
                      {notesLoading ? (
                        <p role="status" className="mt-4 text-sm text-white/45">Loading notes…</p>
                      ) : notesError ? (
                        <div role="alert" className="mt-4">
                          <p className="text-sm text-red-300">Notes could not be loaded.</p>
                          <button type="button" onClick={() => {
                            setNotesResult(null)
                            setNotesRetry((current) => current + 1)
                          }} className="mt-2 text-xs underline underline-offset-4">Try again</button>
                        </div>
                      ) : notes.length === 0 ? (
                        <p className="mt-4 text-sm text-white/45">No notes yet.</p>
                      ) : (
                        <ul className="mt-4 space-y-3">
                          {notes.map((note) => (
                            <li key={note.id} className="border-l border-white/15 pl-3">
                              <p className="whitespace-pre-wrap text-sm leading-6 text-white/70">{note.body}</p>
                              <p className="mt-1 text-[9px] text-white/35">{note.authorId === userId ? 'You' : 'Team member'} · {new Date(note.createdAt).toLocaleString()}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <form onSubmit={handleNoteSubmit} className="grid content-start gap-3">
                      <label htmlFor={`lead-note-${lead.id}`} className="text-[9px] uppercase tracking-[0.17em] text-[var(--agency-color-accent)]">Add a private note</label>
                      <textarea id={`lead-note-${lead.id}`} name="note" rows={3} maxLength={2000} className="border border-white/15 bg-[var(--agency-color-panel)] px-3 py-3 text-sm text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--agency-color-accent)]" />
                      {noteError && <p role="alert" className="text-xs text-red-300">{noteError}</p>}
                      <button type="submit" disabled={savingNote || notesLoading || notesError} className="justify-self-start bg-[var(--agency-color-accent)] px-5 py-3 text-[9px] font-bold uppercase tracking-[0.15em] text-[var(--agency-color-ink)] hover:bg-[var(--agency-color-accent-hover)] disabled:cursor-wait disabled:opacity-60">
                        {savingNote ? 'Saving…' : 'Save note'}
                      </button>
                    </form>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
