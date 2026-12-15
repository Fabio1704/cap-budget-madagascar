// Crée un brouillon d'e-mail de bienvenue dans Brew via son serveur MCP, puis
// affiche le lien de relecture Brew. Rien n'est envoyé ni publié.
// Usage : BREW_API_KEY=brew_... bun scripts/brew-welcome-draft.ts
import process from 'node:process'

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

const MCP_URL = 'https://brew.new/api/mcp'
const POLL_INTERVAL_MS = 5_000
const BRAND_TIMEOUT_MS = 90_000
const EMAIL_TIMEOUT_MS = 180_000

// L'accroche décrit la marque : Cap, un espace personnel de budget, dépenses et
// épargne en ariary (MGA), avec une interface en français.
const WELCOME_PROMPT = [
  'Rédige un e-mail de bienvenue pour Cap, un espace personnel de budget, de suivi',
  'des dépenses et d’épargne, en français, en ariary (MGA).',
  'Ton chaleureux et sobre, une seule idée par paragraphe, tutoiement.',
  'Structure : un titre d’accueil, deux courts paragraphes qui expliquent le suivi',
  'du mois et les budgets par catégorie, puis un bouton « Commencer » vers le',
  'tableau de bord. Garde la charte de la marque, sans emoji et sans image',
  'inutile. Ne mentionne aucun prix.',
].join(' ')

type Json = Record<string, unknown>

function fail(message: string): never {
  console.error(`✖ ${message}`)
  process.exit(1)
}

function asRecord(value: unknown): Json | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Json)
    : undefined
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** Première valeur trouvée sous l'une des clés, en profondeur. */
function findValue(data: unknown, keys: string[], depth = 0): unknown {
  if (depth > 6) return undefined
  const record = asRecord(data)
  if (!record) {
    if (Array.isArray(data)) {
      for (const item of data) {
        const hit = findValue(item, keys, depth + 1)
        if (hit !== undefined) return hit
      }
    }
    return undefined
  }
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) return record[key]
  }
  for (const value of Object.values(record)) {
    const hit = findValue(value, keys, depth + 1)
    if (hit !== undefined) return hit
  }
  return undefined
}

/** Premier lien Brew, à défaut le premier lien http trouvé. */
function findReviewLink(data: unknown, text: string): string | undefined {
  const urls = new Set<string>()
  const collect = (value: unknown, depth = 0) => {
    if (depth > 6) return
    if (typeof value === 'string') {
      if (/^https?:\/\//.test(value)) urls.add(value)
      return
    }
    if (Array.isArray(value)) {
      for (const item of value) collect(item, depth + 1)
      return
    }
    const record = asRecord(value)
    if (record) for (const item of Object.values(record)) collect(item, depth + 1)
  }
  collect(data)
  for (const match of text.matchAll(/https?:\/\/[^\s)"'<>]+/g)) urls.add(match[0])
  const brew = [...urls].filter((url) => url.includes('brew.new'))
  return brew.find((url) => /email|design|edit/i.test(url)) ?? brew[0]
}

const apiKey = process.env.BREW_API_KEY?.trim()
if (!apiKey) {
  fail(
    'BREW_API_KEY manquant. Créez une clé dans Brew → Settings → API, ' +
      'puis lancez : BREW_API_KEY=brew_… bun scripts/brew-welcome-draft.ts',
  )
}

const client = new Client({ name: 'cap-brew-welcome-draft', version: '0.1.0' })
const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
  requestInit: { headers: { Authorization: `Bearer ${apiKey}` } },
})

type ToolResult = { text: string; data: unknown }

const tool = async (name: string, args: Json = {}): Promise<ToolResult> => {
  const result = await client.callTool({ name, arguments: args })
  const content = Array.isArray(result.content) ? result.content : []
  const text = content
    .map((item) => (item.type === 'text' ? item.text : `[${item.type}]`))
    .join('\n')
  if (result.isError) fail(`${name} a échoué :\n${text}`)
  const data = result.structuredContent ?? parseJson(text) ?? text
  return { text, data }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function main() {
  console.log(`→ Connexion à ${MCP_URL}`)
  await client.connect(transport)

  const server = client.getServerCapabilities()
  const { tools } = await client.listTools()
  const names = tools.map((item) => item.name)
  console.log(`✔ Connecté — ${names.length} outils : ${names.join(', ')}`)
  if (!server?.tools) fail('Le serveur ne déclare pas la capacité « tools ».')

  for (const required of ['get_brew_capabilities', 'list_brands', 'get_brand', 'create_email', 'get_email']) {
    if (!names.includes(required)) fail(`Outil MCP « ${required} » absent de ce serveur.`)
  }

  // 1. Portée de la connexion.
  const capabilities = await tool('get_brew_capabilities')
  const scope = asRecord(capabilities.data)
  console.log(
    `✔ get_brew_capabilities : ${scope ? JSON.stringify(scope).slice(0, 400) : capabilities.text.slice(0, 400)}`,
  )

  // 2. Marque et disponibilité.
  const brandsResult = await tool('list_brands')
  const brandsRaw = findValue(brandsResult.data, ['brands'])
  const brands = Array.isArray(brandsRaw) ? brandsRaw.map(asRecord).filter(Boolean) : []
  if (brands.length === 0) fail('Aucune marque accessible avec cette clé Brew.')
  const wantedId = process.env.BREW_BRAND_ID?.trim()
  const brand = (wantedId && brands.find((item) => item && findValue(item, ['brandId', 'id']) === wantedId)) || brands[0]
  const brandId = findValue(brand, ['brandId', 'id'])
  if (typeof brandId !== 'string') fail('Impossible de lire le brandId de la marque.')
  const brandName = findValue(brand, ['name', 'brandName'])
  console.log(`→ Marque : ${typeof brandName === 'string' ? brandName : brandId} (${brandId})`)

  const scoped = brands.length > 1 || Boolean(wantedId) ? { brand_id: brandId } : {}
  const brandDeadline = Date.now() + BRAND_TIMEOUT_MS
  let brandData: unknown = brand
  for (;;) {
    const status = findValue(brandData, ['status', 'extractionStatus'])
    if (findValue(brandData, ['ready']) === true || status === 'ready' || status === 'completed') break
    if (status === 'failed' || status === 'error') {
      fail(`L'extraction de la marque a échoué (statut « ${String(status)} »).`)
    }
    if (Date.now() > brandDeadline) fail('La marque Brew n’est pas prête (délai dépassé).')
    await sleep(POLL_INTERVAL_MS)
    const brandResult = await tool('get_brand', { ...scoped, include: ['emailDesign', 'imageStyle'] })
    brandData = brandResult.data
    console.log(`… get_brand : ${String(findValue(brandData, ['status', 'extractionStatus']) ?? 'en attente')}`)
  }
  console.log('✔ Marque prête.')

  // 3. Un seul brouillon, via create_email.
  console.log('→ create_email (brouillon de bienvenue)')
  const created = await tool('create_email', { ...scoped, prompt: WELCOME_PROMPT, lang: 'fr' })
  const emailId = findValue(created.data, ['emailId', 'id'])
  if (typeof emailId !== 'string') fail(`create_email n’a pas renvoyé d’emailId :\n${created.text}`)
  const runId = findValue(created.data, ['runId'])
  console.log(`✔ create_email : ${emailId}${typeof runId === 'string' ? ` (run ${runId})` : ''}`)

  // 4. Attendre la fin de la génération sans relancer create_email.
  let emailData = created.data
  const emailDeadline = Date.now() + EMAIL_TIMEOUT_MS
  for (;;) {
    const status = findValue(emailData, ['status', 'generationStatus', 'runStatus'])
    if (findValue(emailData, ['ready']) === true || status === 'ready' || status === 'completed') break
    if (status === 'failed' || status === 'error') fail(`La génération de l’e-mail a échoué (statut « ${String(status)} »).`)
    if (Date.now() > emailDeadline) {
      console.log(`! Génération encore en cours après ${EMAIL_TIMEOUT_MS / 1000} s : ${emailId}`)
      break
    }
    await sleep(POLL_INTERVAL_MS)
    const args: Json = { emailId, preview: false }
    if (typeof runId === 'string') args.runId = runId
    const polled = await tool('get_email', args)
    emailData = polled.data
    console.log(`… get_email : ${String(findValue(emailData, ['status', 'generationStatus', 'runStatus']) ?? 'en attente')}`)
  }

  const subject = findValue(emailData, ['subject', 'title'])
  if (typeof subject === 'string') console.log(`✔ Sujet : ${subject}`)
  const link = findReviewLink(emailData, created.text)
  console.log(link ? `✔ Lien de relecture Brew : ${link}` : `✔ Brouillon ${emailId} — lien non fourni dans la réponse.`)
  console.log('Brouillon enregistré. Aucun envoi, aucune publication, aucune automatisation.')
}

try {
  await main()
} catch (error) {
  fail(error instanceof Error ? error.message : String(error))
} finally {
  await client.close().catch(() => {})
}
