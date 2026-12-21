// FILE LOCATION: pages/api/admin-rehearsal.js
//
// Admin side of the rehearsal feature. Only the admin user (ADMIN_USER_ID) can use it.
// Uses the same env vars as pages/api/rehearsal.js (SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY).

import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'

// ── SETTINGS ────────────────────────────────────────────────────────────────
const ADMIN_USER_ID = '8ce9e75b-9309-4ce9-8d01-9e840431c572'   // same admin id your admin pages use
const FROM = 'Tascosa Audio <info@tascosaaudio.com>'
const DEFAULT_PRICE = 150
// ────────────────────────────────────────────────────────────────────────────

const money = (n) => Math.round((Number(n) || 0) * 100) / 100

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}
function pretty(d) {
  return d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : '—'
}
function prettyTime(t) {
  if (!t) return '—'
  const [h, m] = String(t).split(':')
  const d = new Date(); d.setHours(Number(h), Number(m), 0, 0)
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

async function sendMail(to, subject, html) {
  try {
    if (!process.env.RESEND_API_KEY || !to) return false
    const resend = new Resend(process.env.RESEND_API_KEY)
    const r = await resend.emails.send({ from: FROM, to, subject, html })
    if (r?.error) { console.error('Resend error', r.error); return false }
    return true
  } catch (e) {
    console.error('Resend failed', e)
    return false
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return res.status(500).json({ error: 'Server is missing SUPABASE_SERVICE_ROLE_KEY.' })
  const db = createClient(url, key, { auth: { persistSession: false } })

  // Who is asking? Must be an admin.
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  const { data: u } = token ? await db.auth.getUser(token) : { data: null }
  if (!u?.user || u.user.id !== ADMIN_USER_ID) {
    return res.status(403).json({ error: 'Admins only.' })
  }

  const { clientId, action } = req.body || {}
  const body = req.body || {}
  if (!clientId) return res.status(400).json({ error: 'Missing client.' })

  const { data: c } = await db.from('clients').select('*').eq('id', clientId).maybeSingle()
  if (!c) return res.status(404).json({ error: 'Client not found.' })

  const status = c.rehearsal_status || 'none'
  const paid = !!c.rehearsal_paid
  const price = money(body.price ?? c.rehearsal_price ?? DEFAULT_PRICE)
  const feeIn = !!c.rehearsal_fee_in_contract
  const oldPrice = money(c.rehearsal_price ?? DEFAULT_PRICE)
  const names = [c.person1_first_name, c.person2_first_name].filter(Boolean).join(' & ') || 'there'

  // Find the client's email for notifications
  let clientEmail = c.email || null
  try {
    if (c.user_id) {
      const { data: au } = await db.auth.admin.getUserById(c.user_id)
      clientEmail = au?.user?.email || clientEmail
    }
  } catch (_) { /* fall back to clients.email */ }

  const sign = '<p>Tascosa Audio<br>806-670-7913</p>'
  let patch = {}
  let mail = null

  if (action === 'approve') {
    if (status !== 'requested') return res.status(400).json({ error: 'There is no pending request to approve.' })
    const date = body.date || c.rehearsal_date
    const time = body.time || c.rehearsal_time
    const location = (body.location || c.rehearsal_location || '').trim()
    if (!date || !time || !location) return res.status(400).json({ error: 'Date, time and location are needed.' })
    patch = {
      rehearsal_status: 'confirmed', rehearsal_date: date, rehearsal_time: time,
      rehearsal_location: location, rehearsal_price: price, rehearsal_admin_note: null,
      rehearsal_fee_in_contract: true,
      total_contract: money((Number(c.total_contract) || 0) + price),
      balance_due: money((Number(c.balance_due) || 0) + price),
    }
    mail = {
      subject: 'Your rehearsal is confirmed',
      html: `<p>Hi ${esc(c.person1_first_name || names)},</p>
        <p>Good news, we have your rehearsal on our calendar:</p>
        <p><b>${esc(pretty(date))}</b> at <b>${esc(prettyTime(time))}</b><br>${esc(location)}</p>
        <p>The rehearsal fee is <b>$${price}</b>. It has been added to your balance and is due to lock in the time. Pay by card, Venmo, or Cash App, just text us at 806-670-7913. You can see it any time on your dashboard.</p>${sign}`,
    }
  }

  else if (action === 'decline') {
    if (status !== 'requested' && status !== 'confirmed') return res.status(400).json({ error: 'Nothing to decline.' })
    if (paid) return res.status(400).json({ error: 'This one is paid. Use Reset to refund and clear it.' })
    const note = String(body.note || '').trim().slice(0, 500)
    patch = { rehearsal_status: 'declined', rehearsal_admin_note: note || null, rehearsal_fee_in_contract: false }
    if (feeIn) {
      patch.total_contract = money(Math.max((Number(c.total_contract) || 0) - oldPrice, 0))
      patch.balance_due = money(Math.max((Number(c.balance_due) || 0) - oldPrice, 0))
    }
    mail = {
      subject: 'About your rehearsal request',
      html: `<p>Hi ${esc(c.person1_first_name || names)},</p>
        <p>Thank you for asking about having us at your rehearsal. Unfortunately we are not able to make that time.</p>
        ${note ? `<p>${esc(note).replace(/\n/g, '<br>')}</p>` : ''}
        <p>You are welcome to send a different date and time from your dashboard, or text us at 806-670-7913 and we will find something that works.</p>${sign}`,
    }
  }

  else if (action === 'markPaid') {
    if (status !== 'confirmed') return res.status(400).json({ error: 'Confirm the rehearsal first.' })
    if (paid) return res.status(400).json({ error: 'Already marked paid.' })
    patch = { rehearsal_paid: true }
    // Only move money if the fee was added on top of the contract. If the rehearsal was already
    // in the original quote, the contract total already covers it, so just flag it paid.
    if (feeIn) {
      patch.total_paid = money((Number(c.total_paid) || 0) + oldPrice)
      patch.balance_due = money(Math.max((Number(c.balance_due) || 0) - oldPrice, 0))
    }
    mail = {
      subject: 'Rehearsal payment received',
      html: `<p>Hi ${esc(c.person1_first_name || names)},</p>
        <p>We got your rehearsal payment, so you are all set. We will see you on <b>${esc(pretty(c.rehearsal_date))}</b> at <b>${esc(prettyTime(c.rehearsal_time))}</b>.</p>${sign}`,
    }
  }

  else if (action === 'add') {
    // Add or overwrite a rehearsal directly (phone call, or already in the original quote)
    if (status === 'confirmed' && paid) return res.status(400).json({ error: 'Paid already. Use Reset first.' })
    const date = body.date, time = body.time, location = String(body.location || '').trim()
    if (!date || !time || !location) return res.status(400).json({ error: 'Date, time and location are needed.' })
    const included = body.includedInQuote === true
    // undo any fee previously added so the math stays clean
    let contract = Number(c.total_contract) || 0
    let balance = Number(c.balance_due) || 0
    if (feeIn) { contract -= oldPrice; balance -= oldPrice }
    if (!included) { contract += price; balance += price }
    patch = {
      rehearsal_status: 'confirmed', rehearsal_date: date, rehearsal_time: time, rehearsal_location: location,
      rehearsal_price: price, rehearsal_admin_note: null, rehearsal_fee_in_contract: !included,
      total_contract: money(Math.max(contract, 0)), balance_due: money(Math.max(balance, 0)),
    }
    if (body.markPaid === true) {
      patch.rehearsal_paid = true
      if (!included) {
        patch.total_paid = money((Number(c.total_paid) || 0) + price)
        patch.balance_due = money(Math.max(patch.balance_due - price, 0))
      }
    }
  }

  else if (action === 'reset') {
    let contract = Number(c.total_contract) || 0
    let balance = Number(c.balance_due) || 0
    let totalPaid = Number(c.total_paid) || 0
    if (feeIn) {
      contract -= oldPrice
      if (paid) totalPaid -= oldPrice   // refunded: take it back out of paid
      else balance -= oldPrice
    }
    patch = {
      rehearsal_status: 'none', rehearsal_paid: false, rehearsal_fee_in_contract: false,
      rehearsal_date: null, rehearsal_time: null, rehearsal_location: null,
      rehearsal_notes: null, rehearsal_admin_note: null, rehearsal_requested_at: null,
      total_contract: money(Math.max(contract, 0)), total_paid: money(Math.max(totalPaid, 0)),
      balance_due: money(Math.max(balance, 0)),
    }
  }

  else return res.status(400).json({ error: 'Unknown action.' })

  const { data: updated, error } = await db.from('clients').update(patch).eq('id', clientId).select('*').maybeSingle()
  if (error || !updated) return res.status(500).json({ error: 'Could not save. ' + (error?.message || '') })

  let emailed = null
  if (mail && body.notify !== false) emailed = await sendMail(clientEmail, mail.subject, mail.html)
  return res.status(200).json({ ok: true, client: updated, emailed, notifiedTo: mail ? clientEmail : null })
}
