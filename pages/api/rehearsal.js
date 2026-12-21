// FILE LOCATION: pages/api/rehearsal.js
//
// Handles rehearsal requests and cancellations from the client dashboard.
// The browser sends the client's login token; this route checks it, checks the rules,
// writes to Supabase with the service key, and sends the emails.
//
// NEEDS THESE ENVIRONMENT VARIABLES IN VERCEL:
//   NEXT_PUBLIC_SUPABASE_URL        (you already have this)
//   SUPABASE_SERVICE_ROLE_KEY       (Supabase > Project Settings > API > service_role. Keep it secret.)
//   RESEND_API_KEY                  (you already have this for the quote form)

import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'

// ── SETTINGS ────────────────────────────────────────────────────────────────
const REHEARSAL_PRICE = 150
const CUTOFF_DAYS = 14                                   // requests close this many days before the event
const ADMIN_EMAIL = 'andy@tascosaaudio.com'              // where request emails go
const FROM = 'Tascosa Audio <info@tascosaaudio.com>'     // must match a sender you already use in Resend
// ────────────────────────────────────────────────────────────────────────────

function chicagoToday() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }) // YYYY-MM-DD
}

function daysBetween(fromISO, toISO) {
  return Math.round((Date.parse(toISO + 'T00:00:00Z') - Date.parse(fromISO + 'T00:00:00Z')) / 86400000)
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

function pretty(dateISO) {
  if (!dateISO) return '—'
  return new Date(dateISO + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
}

function prettyTime(t) {
  if (!t) return '—'
  const [h, m] = t.split(':')
  const d = new Date(); d.setHours(Number(h), Number(m), 0, 0)
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

async function sendMail(to, subject, html) {
  try {
    if (!process.env.RESEND_API_KEY) return false
    const resend = new Resend(process.env.RESEND_API_KEY)
    const res = await resend.emails.send({ from: FROM, to, subject, html })
    if (res?.error) { console.error('Resend error', res.error); return false }
    return true
  } catch (err) {
    console.error('Resend failed', err)
    return false
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) return res.status(500).json({ error: 'Server is not set up yet. Please call or text Andy at 806-670-7913.' })
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })

  // 1. Who is asking?
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return res.status(401).json({ error: 'Please sign in again.' })
  const { data: userData, error: userErr } = await admin.auth.getUser(token)
  const user = userData?.user
  if (userErr || !user) return res.status(401).json({ error: 'Please sign in again.' })

  // 2. Which client row is theirs? (either partner can sign in)
  const { data: client } = await admin
    .from('clients')
    .select('*')
    .or(`user_id.eq.${user.id},user_id_2.eq.${user.id}`)
    .maybeSingle()
  if (!client) return res.status(404).json({ error: 'We could not find your account.' })

  const body = req.body || {}
  const status = client.rehearsal_status || 'none'
  const names = [client.person1_first_name, client.person2_first_name].filter(Boolean).join(' & ') || 'A client'
  const weddingISO = client.wedding_date ? String(client.wedding_date).slice(0, 10) : null
  const price = Number(client.rehearsal_price) || REHEARSAL_PRICE

  // ── REQUEST ────────────────────────────────────────────────────────────────
  if (body.action === 'request') {
    if (client.rehearsal_paid) return res.status(400).json({ error: 'Your rehearsal is already paid. Call or text Andy to change anything.' })
    if (status === 'requested' || status === 'confirmed') return res.status(400).json({ error: 'You already have a rehearsal request in. Refresh the page to see its status.' })

    const today = chicagoToday()
    if (weddingISO && daysBetween(today, weddingISO) < CUTOFF_DAYS) {
      return res.status(400).json({ error: `Rehearsal requests close ${CUTOFF_DAYS} days before your event. Please call or text Andy at 806-670-7913.` })
    }

    const date = String(body.date || '')
    const time = String(body.time || '')
    const location = String(body.location || '').trim().slice(0, 200)
    const notes = String(body.notes || '').trim().slice(0, 1000)

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today) return res.status(400).json({ error: 'Please pick a rehearsal date that has not passed.' })
    if (weddingISO && date >= weddingISO) return res.status(400).json({ error: 'The rehearsal needs to be before your event date.' })
    if (!/^\d{2}:\d{2}$/.test(time)) return res.status(400).json({ error: 'Please pick a start time.' })
    if (!location) return res.status(400).json({ error: 'Please tell us where the rehearsal is.' })
    if (body.agree !== true) return res.status(400).json({ error: `Please confirm you understand the rehearsal is an additional $${price}.` })

    const { data: updated, error: upErr } = await admin
      .from('clients')
      .update({
        rehearsal_status: 'requested',
        rehearsal_date: date,
        rehearsal_time: time,
        rehearsal_location: location,
        rehearsal_notes: notes || null,
        rehearsal_admin_note: null,
        rehearsal_price: price,
        rehearsal_requested_at: new Date().toISOString(),
      })
      .eq('id', client.id)
      .eq('rehearsal_status', status) // stops two taps from racing each other
      .select('*')
      .maybeSingle()
    if (upErr || !updated) return res.status(409).json({ error: 'Something changed while you were sending that. Refresh and try again.' })

    const details = `
      <p><b>${esc(names)}</b><br>Event: ${esc(pretty(weddingISO))}${client.venue ? ' at ' + esc(client.venue) : ''}</p>
      <p><b>Preferred rehearsal</b><br>${esc(pretty(date))} at ${esc(prettyTime(time))}<br>Location: ${esc(location)}</p>
      ${notes ? `<p><b>Notes</b><br>${esc(notes).replace(/\n/g, '<br>')}</p>` : ''}`

    const toAndy = await sendMail(
      ADMIN_EMAIL,
      `Rehearsal request: ${names}`,
      `<h2>New rehearsal request</h2>${details}
       <p>Client email: ${esc(user.email)}${client.phone ? '<br>Phone: ' + esc(client.phone) : ''}</p>
       <p>Client id: ${esc(client.id)}</p>
       <p>Check your calendar, then approve or decline (SQL lines are at the bottom of rehearsal-setup.sql).</p>`
    )
    await sendMail(
      user.email,
      'We got your rehearsal request',
      `<p>Hi ${esc(client.person1_first_name || 'there')},</p>
       <p>Thanks for asking about having us at your rehearsal. We are checking our calendar and will get back to you within 24 hours.</p>
       ${details}
       <p>As a reminder, rehearsal attendance is an additional $${price}. It is only added after we confirm we are available. You can cancel the request any time from your dashboard until it is paid.</p>
       <p>Tascosa Audio<br>806-670-7913</p>`
    )
    return res.status(200).json({ ok: true, emailed: toAndy, client: updated })
  }

  // ── CANCEL ─────────────────────────────────────────────────────────────────
  if (body.action === 'cancel') {
    if (client.rehearsal_paid) return res.status(400).json({ error: 'Paid rehearsals cannot be cancelled online. Please call or text Andy at 806-670-7913.' })
    if (status === 'none' || status === 'declined') return res.status(400).json({ error: 'There is no active rehearsal to cancel.' })

    const patch = {
      rehearsal_status: 'none',
      rehearsal_date: null,
      rehearsal_time: null,
      rehearsal_location: null,
      rehearsal_notes: null,
      rehearsal_admin_note: null,
      rehearsal_requested_at: null,
      rehearsal_fee_in_contract: false,
    }
    // If the fee was already added to their contract, take it back out.
    let feeRemoved = false
    if (client.rehearsal_fee_in_contract) {
      patch.total_contract = Math.max((Number(client.total_contract) || 0) - price, 0)
      patch.balance_due = Math.max((Number(client.balance_due) || 0) - price, 0)
      feeRemoved = true
    }

    const { data: updated, error: upErr } = await admin
      .from('clients')
      .update(patch)
      .eq('id', client.id)
      .eq('rehearsal_status', status)
      .eq('rehearsal_paid', false)
      .select('*')
      .maybeSingle()
    if (upErr || !updated) return res.status(409).json({ error: 'Something changed while you were cancelling. Refresh and try again.' })

    await sendMail(
      ADMIN_EMAIL,
      `Rehearsal cancelled: ${names}`,
      `<h2>Rehearsal cancelled</h2>
       <p><b>${esc(names)}</b> cancelled their rehearsal (${esc(status)}).</p>
       <p>${feeRemoved ? `The $${price} fee was taken back out of their contract and balance automatically.` : 'No fee had been added to their contract.'}</p>
       <p>Client id: ${esc(client.id)}</p>`
    )
    return res.status(200).json({ ok: true, client: updated })
  }

  return res.status(400).json({ error: 'Unknown request.' })
}
