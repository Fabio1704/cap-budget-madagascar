import type { Env } from './env'

// Two ways to send the password e-mail, both plain HTTP from a Worker.
// - Brevo (https://brevo.com): free plan, 300 mails a day, and one *verified
//   sender address* is enough. It can write to anyone, no domain needed.
// - Resend (https://resend.com): kept as a fallback. Its free plan only writes
//   to the address of the account owner until a domain is verified.
// BREVO_API_KEY wins when both are set. MAIL_FROM is the sender, for example
// "Cap <mon.adresse@gmail.com>".
export type MailResult = { ok: true } | { ok: false; status: number; detail: string }

export async function mailConfigured(env: Env): Promise<boolean> {
  return Boolean(env.BREVO_API_KEY || env.RESEND_API_KEY)
}

function parseFrom(value: string | undefined): { email: string; name: string } | null {
  const raw = (value ?? '').trim()
  if (!raw) return null
  const angled = /^(.*)<([^<>]+)>$/.exec(raw)
  if (angled) {
    const name = angled[1].trim().replace(/^["']|["']$/g, '')
    return { email: angled[2].trim(), name: name || 'Cap' }
  }
  return { email: raw, name: 'Cap' }
}

export async function sendMail(env: Env, message: { to: string; subject: string; text: string }): Promise<MailResult> {
  const from = parseFrom(env.MAIL_FROM)
  let url: string
  let headers: Record<string, string>
  let body: unknown

  if (env.BREVO_API_KEY) {
    if (!from) return { ok: false, status: 0, detail: 'no sender' }
    url = 'https://api.brevo.com/v3/smtp/email'
    headers = { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' }
    body = { sender: from, to: [{ email: message.to }], subject: message.subject, textContent: message.text }
  } else if (env.RESEND_API_KEY) {
    url = 'https://api.resend.com/emails'
    headers = { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' }
    body = {
      from: env.MAIL_FROM || 'Cap <onboarding@resend.dev>',
      to: [message.to],
      subject: message.subject,
      text: message.text,
    }
  } else {
    return { ok: false, status: 0, detail: 'no key' }
  }

  let response: Response
  try {
    response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) })
  } catch (cause) {
    console.error('mail failed', cause)
    return { ok: false, status: 0, detail: 'network' }
  }
  if (!response.ok) {
    const detail = await response.text()
    console.error('mail failed', response.status, detail)
    return { ok: false, status: response.status, detail }
  }
  return { ok: true }
}

// Turns a refused send into one short sentence the person can act on.
export function mailProblem(result: { status: number; detail: string }): string {
  const detail = result.detail.toLowerCase()
  if (result.status === 0 && result.detail === 'no sender') {
    return 'L’adresse d’envoi manque. Mettez MAIL_FROM dans Sites → Secrets.'
  }
  if (detail.includes('only send testing emails') || detail.includes('own email') || detail.includes('verify a domain')) {
    return 'Resend accepte seulement l’adresse du propriétaire du compte tant qu’aucun domaine n’est vérifié.'
  }
  if (detail.includes('sender') && (detail.includes('not valid') || detail.includes('not verified') || detail.includes('invalid'))) {
    return 'L’adresse d’envoi (MAIL_FROM) n’est pas vérifiée chez Brevo. Vérifiez-la dans Senders.'
  }
  if (result.status === 401 || result.status === 403) {
    return 'Le service d’e-mail refuse la clé. Vérifiez BREVO_API_KEY ou RESEND_API_KEY dans Sites → Secrets.'
  }
  if (result.status === 422) return 'Le service d’e-mail refuse cette adresse. Vérifiez l’adresse d’envoi (MAIL_FROM).'
  return 'L’e-mail n’a pas pu être envoyé. Réessayez plus tard.'
}
