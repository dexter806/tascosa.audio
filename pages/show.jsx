// Tascosa Audio — pages/show.jsx  (lives at tascosaaudio.com/show)
//
// January 2027 show special: one QR code on the flyer points here.
// The "Where did you hear about us?" field tells you which event each lead came from.
//
// TO EDIT THE OFFER: change the constants just below. Nothing else needs touching.
// After the deadline passes, the page switches itself back to regular pricing.
//
// Uses the same /api/contact endpoint as the main quote form. The source is also
// written at the top of the message, so it shows up in your email even if the API
// does not read the extra "source" field.

import { useState, useEffect } from "react";
import Head from "next/head";

// ─── OFFER SETTINGS ──────────────────────────────────────────────────────────

const REGULAR_PRICE = "$1,250";
const SHOW_PRICE = "$1,000";
const SAVINGS = "$250";
const DEPOSIT = "$200";
const DEADLINE_LABEL = "February 28, 2027";
const DEADLINE_ISO = "2027-02-28"; // last day the show price is offered (Amarillo time)
const PHONE_DISPLAY = "806-670-7913";
const PHONE_SMS = "+18066707913";

const SOURCES = [
  "Knotting Hill Open House - Jan 9",
  "Knotting Hill Open House - Jan 10",
  "Knotting Hill Open House - Jan 17",
  "Bridal Show - Jan 10",
  "Other",
];

// If someone scans on one of these days, the dropdown is filled in for them.
// Jan 10 is left out on purpose: the open house and the bridal show are the same day.
const SCAN_DAY_GUESS = {
  "2027-01-09": "Knotting Hill Open House - Jan 9",
  "2027-01-17": "Knotting Hill Open House - Jan 17",
};

const INCLUDES = [
  "Up to 6 hours of MC / DJ service",
  "Ceremony music",
  "Reception/dinner music",
  "Wireless mics",
  "Dance lighting",
  "Runs until 12:00 AM",
];

const OTHER_PACKAGES = [
  { tier: "Wedding Reception", price: "$900", desc: "Up to 4 hours of MC / DJ service, reception/dinner music, wireless mic, dance lighting." },
  { tier: "Private Party", price: "$600", desc: "DJ service, dinner/party music, wireless mic, dance lighting." },
];

const REVIEWS = [
  {
    quote: "Absolutely amazing DJ. I am the owner of Knotting Hill Wedding Venue and Andy does a phenomenal job! He has done countless weddings for us! Highly recommend!",
    name: "Nikki P.",
    event: "Owner Knotting Hill Wedding Venue — Amarillo, TX",
  },
  {
    quote: "Andy was absolutely incredible as the DJ for our wedding. He did everything we asked for and then some — like adding soft music during our knot tying so it wasn't awkwardly quiet. He even stayed late so my husband and I could have our private last dance.",
    name: "Lindsey S.",
    event: "Wedding — Amarillo, TX",
  },
  {
    quote: "You guys are the best. Always on time, all the best songs and I can't recommend you guys enough.",
    name: "Grant M.",
    event: "Owner Iron Rose Wedding & Event Center — Amarillo, TX",
  },
];

const EMPTY_FORM = { name: "", email: "", phone: "", eventDate: "", source: "", message: "" };

// ─── SMALL COMPONENTS ────────────────────────────────────────────────────────

const IconSMS = () => (
  <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
    <path fillRule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clipRule="evenodd" />
  </svg>
);

const FormInput = ({ label, id, ...props }) => (
  <div className="w-full">
    <label htmlFor={id} className="block text-sm font-medium text-neutral-300 mb-1.5 ml-1">{label}</label>
    <input
      id={id}
      {...props}
      className="w-full rounded-xl bg-neutral-900 border border-neutral-700 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-tascosa-orange transition-all [color-scheme:dark]"
    />
  </div>
);

// ─── PAGE ────────────────────────────────────────────────────────────────────

export default function ShowSpecial() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [formStatus, setFormStatus] = useState("idle"); // idle | sending | success | error
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
    setExpired(today > DEADLINE_ISO);
    const guess = SCAN_DAY_GUESS[today];
    if (guess) setForm((prev) => (prev.source ? prev : { ...prev, source: guess }));
  }, []);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  const smsBody = expired
    ? "Hi! I'd like to check my date for a wedding DJ.\nMy event date is: \nI heard about you at: "
    : `Hi! I'd like to check my date for the ${SHOW_PRICE} show special.\nMy event date is: \nI heard about you at: `;
  const smsHref = `sms:${PHONE_SMS}?&body=${encodeURIComponent(smsBody)}`;

  async function handleSubmit(e) {
    e.preventDefault();
    setFormStatus("sending");
    const header = `${expired ? "WEDDING FULL SERVICE" : `SHOW SPECIAL (${SHOW_PRICE})`} | Heard about us: ${form.source}`;
    const payload = {
      name: form.name,
      email: form.email,
      phone: form.phone,
      service: "DJ Services",
      pkg: "Wedding Full Service",
      eventDate: form.eventDate,
      source: form.source,
      message: form.message ? `${header}\n\n${form.message}` : header,
    };
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setFormStatus("success");
        setForm(EMPTY_FORM);
      } else {
        setFormStatus("error");
      }
    } catch {
      setFormStatus("error");
    }
    setTimeout(() => setFormStatus("idle"), 8000);
  }

  return (
    <>
      <Head>
        <title>Wedding DJ Show Special | Tascosa Audio — Amarillo, TX</title>
        <meta name="description" content={`Tascosa Audio wedding DJ: up to 6 hours for ${SHOW_PRICE} instead of ${REGULAR_PRICE} when you book by ${DEADLINE_LABEL}.`} />
        {/* Keeps the discount page out of Google. People reach it from the flyer QR code. */}
        <meta name="robots" content="noindex, nofollow" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <div className="min-h-screen bg-neutral-950 text-neutral-100 selection:bg-tascosa-orange selection:text-black pb-24 md:pb-0">

        {/* Background watermark logo, same as the main site */}
        <div className="fixed left-0 top-0 h-full w-96 flex items-center justify-start pointer-events-none z-0 select-none" aria-hidden="true">
          <img src="https://yiyxbvazhfyttauhjmst.supabase.co/storage/v1/object/public/site-images/W451%20(1).jpg" alt="" className="w-96 opacity-[0.08]" style={{ userSelect: "none" }} />
        </div>

        {/* ── HEADER ──────────────────────────────────────────────────── */}
        <header className="sticky top-0 z-50 backdrop-blur-md border-b border-neutral-800/60 bg-neutral-950/80">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 flex h-16 items-center justify-between">
            <a href="https://www.tascosaaudio.com" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
              <img src="/TA Logo.png" alt="Tascosa Audio Logo" className="h-9 w-auto object-contain" />
              <span className="text-lg font-bold tracking-wide">Tascosa Audio</span>
            </a>
            <a href="#request" className="rounded-xl px-4 py-2 bg-tascosa-orange text-black text-sm font-bold hover:brightness-110 transition-all">
              Check my date
            </a>
          </div>
        </header>

        <main className="relative z-10">

          {/* ── HERO ────────────────────────────────────────────────── */}
          <section className="relative isolate overflow-hidden">
            <div className="absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_50%_0%,rgba(255,255,255,0.06),transparent_60%)]" />
            <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-12 pb-12 md:pt-20 md:pb-20">
              <div className="grid md:grid-cols-2 gap-12 items-center">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-tascosa-orange mb-4">
                    Tascosa Audio · Amarillo, TX
                  </p>
                  <h1 className="text-4xl md:text-5xl font-extrabold leading-tight">
                    Thank you for letting us be part of <span className="text-tascosa-orange">your day.</span>
                  </h1>
                  <div className="mt-5 text-neutral-300 text-lg max-w-prose space-y-4">
                    <p>
                      We are a local, owner-operated team born and raised in Amarillo. For over ten years we have
                      made sure events sound right and the dance floor stays full.
                    </p>
                    {!expired && (
                      <p>You stopped by to meet us, so we put together a wedding special just for you.</p>
                    )}
                  </div>
                  {!expired && (
                    <a href="#pricing" className="mt-6 inline-flex items-center gap-2 text-tascosa-orange font-semibold hover:underline">
                      See your show price below
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
                    </a>
                  )}
                  <div className="mt-8 flex gap-3 flex-wrap">
                    <a href="#request" className="rounded-2xl px-6 py-3 bg-tascosa-orange text-black font-semibold shadow hover:brightness-110 transition-all">
                      Check my date
                    </a>
                    <a href={smsHref} className="rounded-2xl px-6 py-3 border border-neutral-700 hover:border-tascosa-orange hover:text-tascosa-orange transition-colors flex items-center gap-2">
                      <IconSMS /> Text {PHONE_DISPLAY}
                    </a>
                  </div>
                  <p className="mt-5 text-sm text-neutral-400">CRAS graduate · 10+ years of experience · Replies within 24 hours</p>
                </div>

                <div className="relative">
                  <div className="aspect-[4/3] rounded-3xl border border-neutral-800 bg-neutral-900 shadow-xl overflow-hidden">
                    <img src="/TA Logo.png" alt="DJ setup and event lighting at an Amarillo wedding — Tascosa Audio" className="h-full w-full object-cover" fetchpriority="high" />
                  </div>
                  {!expired && (
                    <div className="absolute bottom-3 right-3 sm:-bottom-6 sm:-right-6 rounded-3xl bg-neutral-900/90 border border-neutral-800 backdrop-blur p-4 shadow-xl max-w-[260px]">
                      <p className="text-sm">A special just for you. Scroll down for your show price.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* ── THE PACKAGE ─────────────────────────────────────────── */}
          <section id="pricing" className="mx-auto max-w-5xl px-4 sm:px-6 py-10">
            <div className="rounded-3xl border border-tascosa-orange bg-neutral-900 shadow-[0_0_20px_rgba(255,100,0,0.1)] p-8">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <h2 className="text-2xl font-bold">Wedding Full Service</h2>
                  <p className="mt-1 text-sm text-neutral-400">Our most popular wedding package</p>
                </div>
                <span className="text-xs font-bold uppercase tracking-widest text-tascosa-orange bg-tascosa-orange/10 px-4 py-1 rounded-full">
                  {expired ? "Most Popular" : "Show Price"}
                </span>
              </div>

              <div className="mt-6 py-5 border-y border-neutral-800 flex items-baseline flex-wrap gap-x-4 gap-y-1">
                {expired ? (
                  <span className="text-5xl font-black text-white">{REGULAR_PRICE}</span>
                ) : (
                  <>
                    <span className="text-2xl text-neutral-500 line-through decoration-2" aria-label={`Regular price ${REGULAR_PRICE}`}>{REGULAR_PRICE}</span>
                    <span className="text-5xl font-black text-white" aria-label={`Show price ${SHOW_PRICE}`}>{SHOW_PRICE}</span>
                    <span className="sm:ml-auto text-sm font-bold uppercase tracking-widest text-tascosa-orange">Save {SAVINGS}</span>
                  </>
                )}
              </div>

              <ul className="mt-6 grid sm:grid-cols-2 gap-x-8 gap-y-4 text-sm text-neutral-300">
                {INCLUDES.map((f) => (
                  <li key={f} className="flex items-start gap-3"><span className="text-tascosa-orange mt-0.5">✓</span>{f}</li>
                ))}
              </ul>
              <p className="mt-5 text-sm text-neutral-400">Need more time? Extra hours can be added to this package.</p>

              <p className="mt-6 text-xs text-neutral-500 leading-relaxed">
                {expired
                  ? `Show pricing ended ${DEADLINE_LABEL}. `
                  : `Show price applies to bookings made by ${DEADLINE_LABEL}. `}
                A {DEPOSIT} non-refundable deposit secures your date and goes toward your total. Travel fees apply beyond 30 miles of Amarillo.
              </p>

              <a href="#request" className="mt-6 block text-center rounded-xl py-3.5 bg-tascosa-orange text-black font-bold hover:brightness-110 active:scale-95 transition-all">
                Check my date
              </a>
            </div>

            {/* Other packages, regular price */}
            <div className="mt-12">
              <h3 className="text-lg font-bold">Other packages</h3>
              <p className="mt-1 text-sm text-neutral-400">Regular pricing. The show price applies to Wedding Full Service.</p>
              <div className="mt-4 divide-y divide-neutral-800 border-y border-neutral-800">
                {OTHER_PACKAGES.map((p) => (
                  <div key={p.tier} className="py-4 flex items-start justify-between gap-6">
                    <div>
                      <p className="font-semibold text-white">{p.tier}</p>
                      <p className="mt-1 text-sm text-neutral-400">{p.desc}</p>
                    </div>
                    <span className="text-xl font-black text-white flex-none">{p.price}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* ── HOW IT WORKS ────────────────────────────────────────── */}
          <section className="mx-auto max-w-5xl px-4 sm:px-6 py-10 border-t border-neutral-800">
            <h2 className="text-2xl font-bold">How to lock in your date</h2>
            <ol className="mt-6 grid md:grid-cols-3 gap-5">
              {[
                "Send a request below or text your event date.",
                "We confirm your date is open and reply within 24 hours.",
                `A ${DEPOSIT} deposit locks it in and counts toward your total. The balance is due any time up to the day before your event (card, Venmo, or Cash App).`,
              ].map((step, i) => (
                <li key={i} className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-6 flex gap-4 items-start">
                  <span className="flex-none h-9 w-9 rounded-full border-2 border-tascosa-orange text-tascosa-orange font-black flex items-center justify-center">{i + 1}</span>
                  <p className="text-sm text-neutral-300 leading-relaxed">{step}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* ── REVIEWS ─────────────────────────────────────────────── */}
          <section className="mx-auto max-w-5xl px-4 sm:px-6 py-10 border-t border-neutral-800">
            <h2 className="text-2xl font-bold">What clients say</h2>
            <div className="mt-6 grid md:grid-cols-3 gap-5">
              {REVIEWS.map((t) => (
                <figure key={t.name} className="rounded-3xl border border-neutral-800 bg-neutral-900/50 p-6 flex flex-col justify-between">
                  <blockquote className="text-sm text-neutral-300 leading-relaxed italic">&ldquo;{t.quote}&rdquo;</blockquote>
                  <figcaption className="mt-5 pt-5 border-t border-neutral-800">
                    <p className="text-white font-semibold text-sm">{t.name}</p>
                    <p className="text-neutral-500 text-xs mt-0.5">{t.event}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>

          {/* ── REQUEST FORM ────────────────────────────────────────── */}
          <section id="request" className="mx-auto max-w-5xl px-4 sm:px-6 py-16 border-t border-neutral-800 scroll-mt-20">
            <div className="grid lg:grid-cols-5 gap-12">
              <div className="lg:col-span-3">
                <h2 className="text-3xl font-bold">Check your date</h2>
                <p className="mt-2 text-neutral-300">
                  {expired
                    ? "Tell us your date and we will get back to you within 24 hours."
                    : `Tell us your date and we will get back to you within 24 hours. Show price available through ${DEADLINE_LABEL}.`}
                </p>

                <form onSubmit={handleSubmit} className="mt-8 space-y-6">
                  <div className="grid md:grid-cols-2 gap-5">
                    <FormInput label="Your Name" id="name" name="name" value={form.name} onChange={handleChange} required placeholder="John Doe" />
                    <FormInput label="Email Address" id="email" name="email" type="email" value={form.email} onChange={handleChange} required placeholder="john@example.com" />
                  </div>
                  <div className="grid md:grid-cols-2 gap-5">
                    <FormInput label="Phone Number" id="phone" name="phone" type="tel" value={form.phone} onChange={handleChange} placeholder="806-555-0123" />
                    <FormInput label="Event Date" id="eventDate" name="eventDate" type="date" value={form.eventDate} onChange={handleChange} required />
                  </div>
                  <div className="w-full">
                    <label htmlFor="source" className="block text-sm font-medium text-neutral-300 mb-1.5 ml-1">Where did you hear about us?</label>
                    <select id="source" name="source" value={form.source} onChange={handleChange} required className="w-full rounded-xl bg-neutral-900 border border-neutral-700 px-4 py-3 text-white focus:ring-2 focus:ring-tascosa-orange focus:outline-none transition-all appearance-none cursor-pointer">
                      <option value="">Choose one…</option>
                      {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="w-full">
                    <label htmlFor="message" className="block text-sm font-medium text-neutral-300 mb-1.5 ml-1">Event Details <span className="text-neutral-500">(optional)</span></label>
                    <textarea id="message" name="message" value={form.message} onChange={handleChange} rows={4} placeholder="Venue, guest count, and anything you want us to know..." className="w-full rounded-xl bg-neutral-900 border border-neutral-700 px-4 py-3 text-white focus:ring-2 focus:ring-tascosa-orange focus:outline-none transition-all resize-none" />
                  </div>
                  <button type="submit" disabled={formStatus === "sending" || formStatus === "success"} className="w-full md:w-auto rounded-2xl px-10 py-4 bg-tascosa-orange text-black font-black shadow-lg hover:brightness-110 active:scale-95 disabled:opacity-50 transition-all uppercase tracking-wider text-sm">
                    {formStatus === "sending" ? "Sending…" : formStatus === "success" ? "Sent!" : "Check My Date"}
                  </button>
                  {formStatus === "success" && <p className="text-emerald-400 text-sm font-medium flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>Got it! We will be in touch within 24 hours.</p>}
                  {formStatus === "error" && <p className="text-red-400 text-sm font-medium flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-red-400"></span>Something went wrong. Please call or text us directly at {PHONE_DISPLAY}.</p>}
                </form>
              </div>

              <div className="lg:col-span-2">
                <div className="rounded-3xl border border-neutral-800 bg-neutral-900/40 p-8">
                  <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><span className="h-4 w-1 bg-tascosa-orange rounded-full"></span>Prefer to text?</h3>
                  <p className="text-sm text-neutral-400 leading-relaxed">Send your event date and where you heard about us.</p>
                  <a href={smsHref} className="mt-5 flex items-center justify-center gap-3 w-full py-3.5 border border-neutral-700 hover:border-tascosa-orange hover:text-tascosa-orange rounded-2xl font-bold transition-all text-sm">
                    <IconSMS /> Text {PHONE_DISPLAY}
                  </a>
                  <p className="mt-6 text-xs uppercase font-bold text-neutral-500 tracking-widest">Email</p>
                  <a href="mailto:info@tascosaaudio.com" className="text-white hover:text-tascosa-orange transition-colors text-sm">info@tascosaaudio.com</a>
                </div>
              </div>
            </div>
          </section>
        </main>

        {/* ── FOOTER ──────────────────────────────────────────────────── */}
        <footer className="relative z-10 border-t border-neutral-900 bg-neutral-950 py-10">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 flex flex-col md:flex-row justify-between items-center gap-4 text-sm">
            <a href="https://www.tascosaaudio.com" className="text-neutral-400 hover:text-white transition-colors">See the full website</a>
            <p className="text-neutral-600 text-[10px] uppercase tracking-[0.2em]">© {new Date().getFullYear()} Tascosa Audio LLC</p>
          </div>
        </footer>

        {/* Sticky mobile text bar */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 p-3 bg-neutral-950/95 backdrop-blur border-t border-neutral-800">
          <a href={smsHref} className="flex items-center justify-center gap-3 w-full py-3.5 bg-tascosa-orange text-black font-black rounded-2xl shadow-lg active:scale-95 transition-all text-sm">
            <IconSMS /> TEXT US NOW — {PHONE_DISPLAY}
          </a>
        </div>

      </div>
    </>
  );
}
