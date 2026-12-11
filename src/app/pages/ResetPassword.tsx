import { KeyRound, Mail } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { AuthExperience } from '../components/AuthExperience'
import { Button, Input } from '../components/ui'
import { PasswordInput } from '../components/PasswordInput'
import { api } from '../lib/api'

// Two steps. First the person gives the e-mail of the account and the site
// sends one link. The link comes back here with ?token=… and the second step
// asks the new password.
export function ResetPassword() {
  const token = new URLSearchParams(window.location.search).get('token')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [sent, setSent] = useState(false)
  const [done, setDone] = useState(false)

  const send = async (payload: { email: string }) => {
    setPending(true)
    setError(null)
    try {
      await api('/auth/forgot', { method: 'POST', json: payload })
      setSent(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Une erreur est survenue.')
    } finally {
      setPending(false)
    }
  }

  const change = async (payload: { token: string; password: string }) => {
    setPending(true)
    setError(null)
    try {
      await api('/auth/reset', { method: 'POST', json: payload })
      setDone(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Une erreur est survenue.')
    } finally {
      setPending(false)
    }
  }

  const title = token ? 'Nouveau mot de passe' : 'Mot de passe oublié'
  const intro = token
    ? 'Choisissez un nouveau mot de passe. Toutes les anciennes connexions seront fermées.'
    : 'Entrez l’adresse de votre compte. Nous vous envoyons un lien pour choisir un nouveau mot de passe.'

  return (
    <AuthExperience
      hideBottomline
      title={title}
      intro={intro}
      visualTitle={token ? 'Votre espace reste à vous.' : 'Retrouvons l’accès à vos projets.'}
      visualText="Vos données financières restent privées et protégées."
      footer={<>Vous avez déjà accès ? <Link to="/connexion" className="font-medium text-fg underline underline-offset-2">Se connecter</Link></>}
    >
        <div className="mb-4 grid size-10 place-items-center rounded-control bg-accent-soft text-accent">
          {token ? <KeyRound className="size-4.5" /> : <Mail className="size-4.5" />}
        </div>

        {token ? (
          done ? (
            <div className="mt-6 rounded-[14px] bg-bg p-4">
              <p className="text-[13.5px] font-medium">Mot de passe changé.</p>
              <p className="mt-1 text-[13px] text-muted">Vous pouvez vous connecter avec le nouveau.</p>
              <Link to="/connexion" className="mt-3 inline-block text-[13px] font-medium underline underline-offset-2">
                Se connecter
              </Link>
            </div>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void change({ token, password })
              }}
              className="mt-6 flex flex-col gap-3.5"
            >
              <label className="block" htmlFor="reset-password">
                <span className="mb-1.5 block text-[13px] font-medium">Nouveau mot de passe</span>
                <PasswordInput
                  id="reset-password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8 caractères au moins"
                />
              </label>
              {error && <p className="text-[13px] text-danger">{error}</p>}
              <Button variant="primary" type="submit" loading={pending} className="mt-1 w-full">
                Changer le mot de passe
              </Button>
            </form>
          )
        ) : sent ? (
          <div className="mt-6 rounded-[14px] bg-bg p-4">
            <p className="text-[13.5px] font-medium">Regardez votre boîte e-mail.</p>
            <p className="mt-1 text-[13px] text-muted">
              Si un compte existe avec cette adresse, le lien arrive dans une minute. Il reste valable une heure.
            </p>
            <Link to="/connexion" className="mt-3 inline-block text-[13px] font-medium underline underline-offset-2">
              Retour à la connexion
            </Link>
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void send({ email })
            }}
            className="mt-6 flex flex-col gap-3.5"
          >
            <label className="block" htmlFor="reset-email">
              <span className="mb-1.5 block text-[13px] font-medium">Adresse e-mail du compte</span>
              <Input id="reset-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.mg" />
            </label>
            {error && <p className="text-[13px] text-danger">{error}</p>}
            <Button variant="primary" type="submit" loading={pending} className="mt-1 w-full">
              Envoyer le lien
            </Button>
          </form>
        )}
    </AuthExperience>
  )
}
