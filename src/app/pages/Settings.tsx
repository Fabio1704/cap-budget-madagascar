import { useState } from 'react'

import { Avatar, Badge, Button, ConfirmDialog, Field, Input, PageHeader, useToast } from '../components/ui'
import { api, downloadBackup, useApiMutation, useMe } from '../lib/api'

export function Settings() {
  const { data: me } = useMe()
  const toast = useToast()
  const [name, setName] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<'reset' | 'clear' | null>(null)
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    try {
      await downloadBackup()
      toast('Sauvegarde téléchargée')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Sauvegarde impossible', 'danger')
    } finally {
      setSaving(false)
    }
  }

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
          ) : me.capabilities.auth === 'account' ? (
            <div className="flex items-center gap-2">
              <Badge tone="success">Compte</Badge>
              <Button onClick={() => logout.mutate(undefined)} loading={logout.isPending}>
                Se déconnecter
              </Button>
            </div>
          ) : me.capabilities.auth === 'demo' ? (
            <Badge tone="accent">Sans compte</Badge>
          ) : (
            <Badge tone="warning">Utilisateur local</Badge>
          )}
        </div>
        {me.capabilities.auth === 'development' && (
          <p className="mt-2 text-[12.5px] text-faint">La connexion Freebuff n’est pas encore configurée. Lancez l’app avec FREEBUFF_CLIENT_ID pour utiliser un vrai compte.</p>
        )}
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
              className="mt-4 inline-flex h-9 items-center rounded-control bg-fg px-3.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#26262c]"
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

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">Connexions</h2>
        <ul className="mt-3 divide-y divide-line rounded-card border border-line">
          {[
            ['Base de données', me.capabilities.database, 'D1 via la liaison DB'],
            ['Compte Cap', me.capabilities.auth === 'account', 'E-mail et mot de passe'],
            ['Connexion Freebuff', me.capabilities.auth === 'freebuff', 'FREEBUFF_CLIENT_ID'],
          ].map(([label, ok, detail]) => (
            <li key={label as string} className="flex h-13 items-center gap-3 px-4">
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-medium">{label}</span>
                <span className="block truncate text-[12px] text-faint">{detail}</span>
              </span>
              <Badge tone={ok ? 'success' : 'neutral'} dot>
                {ok ? 'Connecté' : 'Non connecté'}
              </Badge>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">Données</h2>
        <div className="mt-3 divide-y divide-line rounded-card border border-line">
          <div className="flex items-center gap-3 p-4">
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-medium">Sauvegarder mes données</span>
              <span className="block text-[12.5px] text-muted">Télécharge un fichier JSON avec vos transactions, budgets et objectifs. Gardez-le : il reste lisible même si le site s’arrête.</span>
            </span>
            <Button onClick={() => void save()} loading={saving}>
              Télécharger
            </Button>
          </div>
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
