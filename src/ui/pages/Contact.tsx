// Contact: one big line, the address (copy on click), the places to find him, and a short form
// that writes a mail (no server: it opens the visitor's mail app with the message filled in).

import { useState, type CSSProperties, type FormEvent } from 'react'
import { CONTACT } from '../../content/pages'
import { Arrow, SplitChars, sound, useMagnetic } from '../kit'
import { PageHead, Sheet } from './Sheet'

/** Touch screens tap, they don't click: the hint says what the hand does. */
const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(hover: none)').matches

export function Contact() {
  const [copied, setCopied] = useState(false)
  const [sent, setSent] = useState(false)
  const send = useMagnetic<HTMLButtonElement>(10)

  // copy the address; the label confirms for two seconds
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT.email)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      location.href = `mailto:${CONTACT.email}`
    }
  }

  // compose a mailto: link from the form (nothing leaves the browser until the visitor sends it)
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const subject = encodeURIComponent(`yoKi · from ${String(d.get('name') || 'a visitor')}`)
    const body = encodeURIComponent(`${String(d.get('message') || '')}\n\n— ${String(d.get('name') || '')} (${String(d.get('email') || '')})`)
    location.href = `mailto:${CONTACT.email}?subject=${subject}&body=${body}`
    setSent(true)
  }

  return (
    <Sheet id="contact" label="Contact">
      <div className="page">
        <PageHead eyebrow={CONTACT.eyebrow} title={<SplitChars text={CONTACT.title} delay={0.55} />} lead={CONTACT.lead} />

        <section className="contact-mail" data-reveal>
          <button className={`contact-address ${copied ? 'is-copied' : ''}`} onClick={copy} data-cursor={copied ? 'copied' : 'copy'} {...sound}>
            <span className="contact-address-text">{CONTACT.email}</span>
            <span className="contact-address-hint">{copied ? 'copied to clipboard' : TOUCH ? 'tap to copy' : 'click to copy'}</span>
          </button>
        </section>

        <section className="contact-grid">
          <ul className="contact-links">
            {CONTACT.links.map((l, i) => (
              <li key={l.label} data-reveal style={{ '--rd': `${i * 0.06}s` } as CSSProperties}>
                <a href={l.href} target={l.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" data-cursor="open" {...sound}>
                  <span className="contact-link-label">{l.label}</span>
                  <span className="contact-link-handle">{l.handle}</span>
                  <Arrow dir="ne" className="contact-link-arrow" />
                </a>
              </li>
            ))}
          </ul>

          <form className="contact-form" onSubmit={submit} data-reveal>
            <label className="field">
              <input name="name" placeholder=" " autoComplete="name" required />
              <span>your name</span>
            </label>
            <label className="field">
              <input name="email" type="email" placeholder=" " autoComplete="email" required />
              <span>your email</span>
            </label>
            <label className="field">
              <textarea name="message" placeholder=" " rows={4} required />
              <span>what's on your mind</span>
            </label>
            <div className="contact-send">
              <button ref={send} type="submit" className="pill is-solid" data-cursor="send" {...sound}>
                {sent ? 'opened in your mail app' : 'send'}
              </button>
              <small>{CONTACT.formNote}</small>
            </div>
          </form>
        </section>
      </div>
    </Sheet>
  )
}
