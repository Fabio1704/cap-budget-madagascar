import { Monitor, Moon, Sun } from 'lucide-react'
import { useState } from 'react'

import { Avatar, Button, ConfirmDialog, Field, Input, PageHeader, useToast } from '../components/ui'
import { api, useApiMutation, useMe } from '../lib/api'
import { useTheme, type Theme } from '../lib/theme'

export function Settings() {
  const { data: me } = useMe()
  const toast = useToast()
  const { theme, setTheme } = useTheme()
  const [name, setName] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<'reset' | 'clear' | 'delete-account' | null>(null)

  const keys = ['me', 'overview', 'transactions', 'categories', 'goals', 'search']

  const rename = useApiMutation((value: string) => api('/workspace', { method: 'PATCH', json: { name: value } }), ['me'], {
    onSuccess: () => toast('Nom enregistré'),
  })
  const reset = useApiMutation(() => api('/workspace/reset', { method: 'POST' }), keys, {
    onSuccess: () => {
      setConfirm(null)
      toast('Données d’exemple restaurées')
    },
  })
  const logout = useApiMutation(() => api('/auth/logout', { method: 'POST' }), keys, {
    onSuccess: () => window.location.assign('/connexion'),
  })
  const deleteAccount = useApiMutation(() => api('/auth/account', { method: 'DELETE' }), keys, {
    onSuccess: () => window.location.assign('/connexion'),
  })
  const clear = useApiMutation(() => api('/workspace/data', { method: 'DELETE' }), keys, {
    onSuccess: () => {
      setConfirm(null)
      toast('Espace vidé')
    },
  })

  if (!me) return null
  const value = name ?? me.workspace.name

  return (
    <div className="mx-auto max-w-[720px] p-5 sm:p-8">
      <PageHeader title="Réglages" />

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">Apparence</h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {(
            [
              ['light', 'Clair', Sun],
              ['dark', 'Sombre', Moon],
              ['system', 'Système', Monitor],
            ] as [Theme, string, typeof Sun][]
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-pressed={theme === value}
              className={`flex h-20 flex-col items-center justify-center gap-2 rounded-card border text-[13px] font-medium transition-colors ${
                theme === value ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:bg-surface-2 hover:text-fg'
              }`}
            >
              <Icon className="size-4.5" />
              {label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[12.5px] text-faint">« Système » suit le réglage clair ou sombre de votre appareil.</p>
      </section>

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">Compte</h2>
        <div className="mt-3 flex items-center gap-4 rounded-card border border-line p-4">
          <Avatar name={me.user.name ?? me.user.email ?? 'Vous'} hue={210} src={me.user.picture} size={48} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-medium">{me.user.name ?? 'Connecté'}</p>
            {me.user.email && <p className="truncate text-[13px] text-muted">{me.user.email}</p>}
          </div>
          {me.capabilities.auth === 'freebuff' ? (
            <form method="post" action="/auth/freebuff/signout">
              <input type="hidden" name="returnTo" value="/" />
              <Button type="submit">Se déconnecter</Button>
            </form>
          ) : (
            <Button onClick={() => logout.mutate(undefined)} loading={logout.isPending}>
              Se déconnecter
            </Button>
          )}
        </div>
      </section>

      {me.capabilities.auth === 'demo' && (
        <section className="mt-8">
          <h2 className="text-[14px] font-semibold">Sans compte</h2>
          <div className="mt-3 rounded-card border border-line p-4">
            <p className="text-[13.5px] leading-relaxed text-muted">
              Vous utilisez Cap sans compte. Vos données sont enregistrées dans une base privée, liée à un cookie de ce navigateur. Personne d’autre ne peut les voir avec le lien du site.
            </p>
            <ul className="mt-3 flex flex-col gap-1.5 text-[13px] text-muted">
              <li>• Si vous videz les cookies ou changez d’appareil, vous repartez d’un espace vide.</li>
              <li>• Un espace invité sans visite pendant 30 jours est supprimé automatiquement, avec ses données.</li>
              <li>• Un compte Freebuff garde vos données sur tous vos appareils.</li>
              <li>• Les données d’un compte et celles du mode démo sont séparées.</li>
            </ul>
            <a
              href="/inscription"
              className="mt-4 inline-flex h-9 items-center rounded-control bg-strong px-3.5 text-[13.5px] font-medium text-on-strong transition-colors hover:bg-strong-hover"
            >
              Créer un compte Cap
            </a>
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">Espace</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (value.trim() && value !== me.workspace.name) rename.mutate(value.trim())
          }}
          className="mt-3 flex items-end gap-2"
        >
          <Field label="Nom" className="flex-1">
            <Input value={value} onChange={(e) => setName(e.target.value)} maxLength={60} />
          </Field>
          <Button variant="primary" type="submit" loading={rename.isPending} disabled={!value.trim() || value === me.workspace.name}>
            Enregistrer
          </Button>
        </form>
        <p className="mt-2 text-[12.5px] text-faint">Ce nom apparaît en haut du menu. Montants en ariary (Ar).</p>
      </section>

      {me.capabilities.auth === 'account' && (
        <section className="mt-8">
          <h2 className="text-[14px] font-semibold">Mon compte</h2>
          <div className="mt-3 rounded-card border border-line">
            <AccountNameForm current={me.user.name ?? ''} />
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">Données</h2>
        <div className="mt-3 divide-y divide-line rounded-card border border-line">
          <div className="flex items-center gap-3 p-4">
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-medium">Charger des données d’exemple</span>
              <span className="block text-[12.5px] text-muted">Remplace tout par un jeu réaliste en ariary, pour découvrir l’app.</span>
            </span>
            <Button onClick={() => setConfirm('reset')}>Restaurer</Button>
          </div>
          <div className="flex items-center gap-3 p-4">
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-medium">Vider l’espace</span>
              <span className="block text-[12.5px] text-muted">Supprime vos transactions, budgets et objectifs. Action définitive.</span>
            </span>
            <Button variant="danger" onClick={() => setConfirm('clear')}>
              Vider
            </Button>
          </div>
          {me.capabilities.auth === 'account' && (
            <div className="flex items-center gap-3 p-4">
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-medium">Supprimer mon compte</span>
                <span className="block text-[12.5px] text-muted">Supprime le compte, l’espace et toutes les données. Action définitive.</span>
              </span>
              <Button variant="danger" onClick={() => setConfirm('delete-account')}>
                Supprimer
              </Button>
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={confirm === 'reset'}
        onClose={() => setConfirm(null)}
        onConfirm={() => reset.mutate(undefined)}
        loading={reset.isPending}
        title="Restaurer les données d’exemple ?"
        description="Tout est remplacé par les données de départ."
        confirmLabel="Restaurer"
      />
      <ConfirmDialog
        open={confirm === 'delete-account'}
        onClose={() => setConfirm(null)}
        onConfirm={() => deleteAccount.mutate(undefined)}
        loading={deleteAccount.isPending}
        title="Supprimer votre compte ?"
        description="Votre compte, votre espace et toutes vos données seront définitivement supprimés. Cette action est irréversible."
        confirmLabel="Tout supprimer"
      />
      <ConfirmDialog
        open={confirm === 'clear'}
        onClose={() => setConfirm(null)}
        onConfirm={() => clear.mutate(undefined)}
        loading={clear.isPending}
        title="Vider l’espace ?"
        description="Chaque transaction, catégorie et objectif est supprimé."
        confirmLabel="Tout supprimer"
      />
    </div>
  )
}

function AccountNameForm({ current }: { current: string }) {
  const toast = useToast()
  const [value, setValue] = useState<string | null>(null)
  const renameAccount = useApiMutation((name: string) => api('/auth/account/name', { method: 'PATCH', json: { name } }), ['me'], {
    onSuccess: () => toast('Nom du compte enregistré'),
  })
  const text = value ?? current
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (text.trim() && text.trim() !== current) renameAccount.mutate(text.trim())
      }}
      className="flex items-end gap-2 p-4"
    >
      <Field label="Nom affiché sur le compte" className="flex-1">
        <Input value={text} onChange={(e) => setValue(e.target.value)} maxLength={60} placeholder="Votre nom" />
      </Field>
      <Button variant="primary" type="submit" loading={renameAccount.isPending} disabled={!text.trim() || text.trim() === current}>
        Enregistrer
      </Button>
    </form>
  )
}
