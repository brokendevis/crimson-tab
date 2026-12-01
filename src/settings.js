import { z } from 'zod'
import { defaultGroups, defaultQuote } from './defaults.js'
import { isProvider } from './search.js'
import { wallpaperSchema } from './wallpaper.js'

export const settingsKey = 'settings'
export const maxBackupBytes = 5 * 1024 * 1024
const maxGroups = 100
const maxLinks = 1000

export class InvalidSettingsError extends Error {}

function required(field) {
  const error = `${field} is required.`
  return z.string({ error }).trim().min(1, error)
}

const linkUrl = required('Link URL').transform((value, ctx) => {
  const url = URL.parse(value)
  if (url && (url.protocol === 'https:' || url.protocol === 'http:')) return url.href
  ctx.addIssue({ code: 'custom', message: 'Links must use an absolute HTTP or HTTPS URL.' })
  return z.NEVER
})

const linkSchema = z.object({
  id: required('ID'),
  title: required('Link title'),
  url: linkUrl,
})

const groupSchema = z.object({
  id: required('ID'),
  name: required('Group name'),
  links: z.array(linkSchema, { error: 'Invalid links.' }),
})

const settingsSchema = z
  .object(
    {
      version: z.literal(1, { error: 'Unsupported settings version.' }),
      quote: z.string({ error: 'Invalid quote.' }),
      groups: z.array(groupSchema, { error: 'Invalid groups.' }),
      provider: z.custom(isProvider, 'Unknown search engine.'),
      wallpaper: wallpaperSchema,
    },
    { error: 'Invalid settings format.' },
  )
  .refine(
    ({ groups }) => {
      const ids = groups.flatMap((group) => [group.id, ...group.links.map((link) => link.id)])
      return new Set(ids).size === ids.length
    },
    { path: ['groups'], message: 'Duplicate group or link ID.' },
  )

function linkCount(groups) {
  return groups.reduce((total, group) => total + group.links.length, 0)
}

export function groupLimitIssue(groups, previousGroups = []) {
  if (groups.length > Math.max(maxGroups, previousGroups.length))
    return `Settings can contain at most ${maxGroups} groups.`
  if (linkCount(groups) > Math.max(maxLinks, linkCount(previousGroups)))
    return `Settings can contain at most ${maxLinks} links in total.`
}

function parseSettings(value) {
  const result = settingsSchema.safeParse(value)
  if (!result.success)
    throw new InvalidSettingsError(result.error.issues[0]?.message ?? 'Invalid settings format.')
  return result.data
}

export function parseBackup(value) {
  const settings = parseSettings(value)
  const issue = groupLimitIssue(settings.groups)
  if (issue) throw new Error(issue)
  encodeBackup(settings)
  return settings
}

export function encodeBackup(settings) {
  const json = JSON.stringify(settings)
  if (new TextEncoder().encode(json).byteLength > maxBackupBytes) {
    throw new Error('Settings exceed the 5 MiB backup limit.')
  }
  return json
}

export function defaults() {
  return {
    version: 1,
    quote: defaultQuote,
    groups: structuredClone(defaultGroups),
    provider: 'firefox',
    wallpaper: { kind: 'preset', id: 'shadow' },
  }
}

export function settingsFromStorage(stored) {
  return stored === undefined ? defaults() : parseSettings(stored)
}

export async function readSettings() {
  const stored = await browser.storage.local.get(settingsKey)
  return settingsFromStorage(stored[settingsKey])
}

function persistSettings(getNext) {
  return navigator.locks.request('violet-start-settings', async () => {
    const next = parseSettings(await getNext())
    encodeBackup(next)
    await browser.storage.local.set({ [settingsKey]: next })
  })
}

export function updateSettings(transform) {
  return persistSettings(async () => transform(await readSettings()))
}

export function replaceSettings(settings) {
  return persistSettings(() => settings)
}

export function resetInvalidSettings() {
  return persistSettings(async () => {
    try {
      await readSettings()
    } catch (cause) {
      if (cause instanceof InvalidSettingsError) return defaults()
      throw cause
    }
    throw new Error('Saved settings are already valid. Reopen Edit to see the current settings.')
  })
}
