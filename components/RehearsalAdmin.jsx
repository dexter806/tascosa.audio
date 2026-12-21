// FILE LOCATION: components/RehearsalAdmin.jsx
//
// Drop-in card for the admin client page. Usage:
//   import RehearsalAdmin from '../../../components/RehearsalAdmin'   (adjust the ../ to match your folder)
//   <RehearsalAdmin client={client} onChange={setClient} />
// `client` is the row from the clients table. `onChange` receives the updated row after any action.

import { useState } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

function fmtDate(d) {
  return d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : '—'
}
function fmtTime(t) {
  if (!t) return '—'
  const [h, m] = String(t).split(':')
  const d = new Date(); d.setHours(Number(h), Number(m), 0, 0)
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

const input = 'w-full rounded-xl bg-neutral-950 border border-neutral-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-tascosa-orange [color-scheme:dark]'
const btn = 'rounded-xl px-4 py-2.5 text-sm font-bold transition-all disabled:opacity-50 active:scale-95'
const primary = btn + ' bg-tascosa-orange text-black hover:brightness-110'
const ghost = btn + ' border border-neutral-700 text-neutral-200 hover:border-neutral-500'
const danger = btn + ' border border-red-400/40 text-red-400 hover:bg-red-400/10'

export default function RehearsalAdmin({ client, onChange }) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null) // { ok, text }
  const [mode, setMode] = useState(null) // 'approve' | 'decline' | 'add' | null
  const [f, setF] = useState({ date: '', time: '', location: '', price: '', note: '', included: false, markPaid: false, notify: true })

  if (!client) return null
  const status = client.rehearsal_status || 'none'
  const paid = !!client.rehearsal_paid
  const price = Number(client.rehearsal_price) || 150
  const feeIn = !!client.rehearsal_fee_in_contract

  const chip =
    paid ? ['Paid', 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30']
    : status === 'confirmed' ? ['Confirmed, unpaid', 'text-tascosa-orange bg-tascosa-orange/10 border-tascosa-orange/30']
    : status === 'requested' ? ['Needs your answer', 'text-yellow-300 bg-yellow-400/10 border-yellow-400/40']
    : status === 'declined' ? ['Declined', 'text-red-400 bg-red-400/10 border-red-400/30']
    : ['None', 'text-neutral-400 bg-neutral-800 border-neutral-700']

  function set(k, v) { setF((p) => ({ ...p, [k]: v })) }

  function open(next) {
    setMsg(null)
    setMode(next)
    setF({
      date: client.rehearsal_date ? String(client.rehearsal_date).slice(0, 10) : '',
      time: client.rehearsal_time || '',
      location: client.rehearsal_location || client.venue || '',
      price: String(price),
      note: '', included: false, markPaid: false, notify: true,
    })
  }

  async function run(action, extra = {}) {
    setBusy(true); setMsg(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/admin-rehearsal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` },
        body: JSON.stringify({ clientId: client.id, action, ...extra }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || 'Something went wrong.')
      onChange && onChange(json.client)
      setMode(null)
      const mailed = json.notifiedTo ? (json.emailed ? ` Email sent to ${json.notifiedTo}.` : ' The client email did not send, so text them.') : ''
      setMsg({ ok: true, text: 'Saved.' + mailed })
    } catch (e) {
      setMsg({ ok: false, text: e.message })
    }
    setBusy(false)
  }

  const money = (n) => '$' + (Number(n) || 0).toFixed(2)

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-bold flex items-center gap-2">
          <span className="h-4 w-1 bg-tascosa-orange rounded-full"></span>
          🎤 Rehearsal
        </h3>
        <span className={`text-xs font-bold border rounded-full px-3 py-1 whitespace-nowrap ${chip[1]}`}>{chip[0]}</span>
      </div>

      {msg && (
        <p className={`text-sm rounded-xl px-4 py-3 border ${msg.ok ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' : 'text-red-400 bg-red-400/10 border-red-400/20'}`}>{msg.text}</p>
      )}

      {status !== 'none' && (
        <div className="space-y-2 text-sm rounded-2xl bg-neutral-800/50 border border-neutral-800 p-4">
          <div className="flex justify-between gap-4"><span className="text-neutral-400">Date</span><span className="text-white font-medium text-right">{fmtDate(client.rehearsal_date)}</span></div>
          <div className="flex justify-between gap-4"><span className="text-neutral-400">Time</span><span className="text-white font-medium">{fmtTime(client.rehearsal_time)}</span></div>
          <div className="flex justify-between gap-4"><span className="text-neutral-400">Location</span><span className="text-white font-medium text-right">{client.rehearsal_location || '—'}</span></div>
          <div className="flex justify-between gap-4"><span className="text-neutral-400">Fee</span><span className="text-white font-medium text-right">{money(price)}{status === 'confirmed' ? (feeIn ? ' (added to contract)' : ' (in original quote)') : ''}</span></div>
          {client.rehearsal_notes && (
            <div className="pt-2 border-t border-neutral-800"><span className="text-neutral-400">Client notes</span><p className="text-white mt-1 whitespace-pre-wrap">{client.rehearsal_notes}</p></div>
          )}
          {status === 'declined' && client.rehearsal_admin_note && (
            <div className="pt-2 border-t border-neutral-800"><span className="text-neutral-400">Your note to client</span><p className="text-white mt-1">{client.rehearsal_admin_note}</p></div>
          )}
        </div>
      )}

      {/* Action buttons */}
      {!mode && (
        <div className="flex flex-wrap gap-2">
          {status === 'requested' && (
            <>
              <button type="button" className={primary} disabled={busy} onClick={() => open('approve')}>Approve</button>
              <button type="button" className={ghost} disabled={busy} onClick={() => open('decline')}>Decline</button>
            </>
          )}
          {status === 'confirmed' && !paid && (
            <>
              <button type="button" className={primary} disabled={busy} onClick={() => run('markPaid')}>Mark paid</button>
              <button type="button" className={ghost} disabled={busy} onClick={() => open('decline')}>Decline / cancel</button>
            </>
          )}
          {(status === 'none' || status === 'declined' || (status === 'confirmed' && !paid)) && (
            <button type="button" className={ghost} disabled={busy} onClick={() => open('add')}>{status === 'confirmed' ? 'Edit details' : 'Add rehearsal manually'}</button>
          )}
          {status !== 'none' && (
            <button
              type="button" className={danger} disabled={busy}
              onClick={() => { if (window.confirm(paid ? 'Reset this rehearsal? The paid amount comes back out of Total Paid (refund).' : 'Clear this rehearsal?')) run('reset') }}
            >Reset</button>
          )}
        </div>
      )}

      {/* Approve / Add form */}
      {(mode === 'approve' || mode === 'add') && (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div><label className="block text-xs text-neutral-400 mb-1 ml-1">Date</label><input type="date" className={input} value={f.date} onChange={(e) => set('date', e.target.value)} /></div>
            <div><label className="block text-xs text-neutral-400 mb-1 ml-1">Time</label><input type="time" className={input} value={f.time} onChange={(e) => set('time', e.target.value)} /></div>
          </div>
          <div><label className="block text-xs text-neutral-400 mb-1 ml-1">Location</label><input type="text" className={input} value={f.location} onChange={(e) => set('location', e.target.value)} /></div>
          <div><label className="block text-xs text-neutral-400 mb-1 ml-1">Fee ($)</label><input type="number" min="0" step="1" className={input} value={f.price} onChange={(e) => set('price', e.target.value)} /></div>
          {mode === 'add' && (
            <>
              <label className="flex items-center gap-2 text-sm text-neutral-300"><input type="checkbox" className="h-4 w-4 accent-[#dc5f14]" checked={f.included} onChange={(e) => set('included', e.target.checked)} /> Already included in their original quote (don't add the fee)</label>
              <label className="flex items-center gap-2 text-sm text-neutral-300"><input type="checkbox" className="h-4 w-4 accent-[#dc5f14]" checked={f.markPaid} onChange={(e) => set('markPaid', e.target.checked)} /> Already paid</label>
            </>
          )}
          {mode === 'approve' && (
            <label className="flex items-center gap-2 text-sm text-neutral-300"><input type="checkbox" className="h-4 w-4 accent-[#dc5f14]" checked={f.notify} onChange={(e) => set('notify', e.target.checked)} /> Email the client</label>
          )}
          <p className="text-xs text-neutral-500">{mode === 'approve' || !f.included ? `Adds ${money(f.price)} to their contract and balance.` : 'No change to their contract or balance.'}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} className={primary}
              onClick={() => run(mode, { date: f.date, time: f.time, location: f.location, price: Number(f.price), includedInQuote: f.included, markPaid: f.markPaid, notify: f.notify })}>
              {busy ? 'Saving…' : mode === 'approve' ? 'Approve and add fee' : 'Save'}
            </button>
            <button type="button" className={ghost} onClick={() => setMode(null)}>Cancel</button>
          </div>
        </div>
      )}

      {/* Decline form */}
      {mode === 'decline' && (
        <div className="space-y-3">
          <div><label className="block text-xs text-neutral-400 mb-1 ml-1">Note to client (optional)</label>
            <textarea rows={3} className={input + ' resize-none'} value={f.note} onChange={(e) => set('note', e.target.value)} placeholder="We are booked that evening. Could you try Thursday?" /></div>
          {feeIn && <p className="text-xs text-neutral-500">The {money(price)} fee will be taken back out of their contract and balance.</p>}
          <label className="flex items-center gap-2 text-sm text-neutral-300"><input type="checkbox" className="h-4 w-4 accent-[#dc5f14]" checked={f.notify} onChange={(e) => set('notify', e.target.checked)} /> Email the client</label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} className={primary} onClick={() => run('decline', { note: f.note, notify: f.notify })}>{busy ? 'Saving…' : 'Decline'}</button>
            <button type="button" className={ghost} onClick={() => setMode(null)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}
