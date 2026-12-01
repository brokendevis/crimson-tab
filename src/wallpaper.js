import { z } from 'zod'

export const wallpapers = { shadow: 'Shadow', raven: 'Raven', eclipse: 'Eclipse' }
const invalidWallpaper = 'Choose a built-in wallpaper or a PNG, JPEG or WebP file.'
const maxImageBytes = 2 * 1024 * 1024
const maxWallpaperPixels = 24_000_000

const imageSignatures = {
  'data:image/png;base64': /^\x89PNG\r\n\x1a\n/,
  'data:image/jpeg;base64': /^\xff\xd8\xff/,
  'data:image/webp;base64': /^RIFF[\s\S]{4}WEBP/,
}

const presetId = z.custom(
  (id) => typeof id === 'string' && Object.hasOwn(wallpapers, id),
  invalidWallpaper,
)

const imageData = z.string().superRefine((dataUrl, ctx) => {
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(dataUrl)) {
    ctx.addIssue({ code: 'custom', message: invalidWallpaper })
    return
  }
  const encoded = dataUrl.slice(dataUrl.indexOf(',') + 1)
  try {
    if (encoded.length > Math.ceil(maxImageBytes / 3) * 4 || atob(encoded).length > maxImageBytes) {
      ctx.addIssue({ code: 'custom', message: 'Wallpaper is larger than 2 MiB.' })
    }
  } catch {
    ctx.addIssue({ code: 'custom', message: 'Invalid wallpaper data.' })
  }
})

export const wallpaperSchema = z.discriminatedUnion(
  'kind',
  [
    z.object({ kind: z.literal('preset'), id: presetId }),
    z.object({ kind: z.literal('custom'), dataUrl: imageData }),
  ],
  { error: invalidWallpaper },
)

export function wallpaperUrl(wallpaper) {
  return wallpaper.kind === 'custom' ? wallpaper.dataUrl : `wallpapers/${wallpaper.id}.webp`
}

export async function checkWallpaper(wallpaper) {
  if (wallpaper.kind === 'preset') return
  const [prefix, encoded] = wallpaper.dataUrl.split(',', 2)
  if (!imageSignatures[prefix]?.test(atob(encoded.slice(0, 16)))) {
    throw new Error('Wallpaper file contents do not match the declared PNG, JPEG or WebP format.')
  }

  const image = new Image()
  image.decoding = 'async'
  const decodeError = 'This wallpaper could not be decoded.'
  await new Promise((resolve, reject) => {
    image.onload = () => resolve()
    image.onerror = () => reject(new Error(decodeError))
    image.src = wallpaper.dataUrl
  })
  if (image.naturalWidth * image.naturalHeight > maxWallpaperPixels) {
    throw new Error('Wallpaper exceeds 24 megapixels.')
  }
  await image.decode().catch(() => {
    throw new Error(decodeError)
  })
}

export async function readWallpaper(file) {
  if (file.size > maxImageBytes) throw new Error('Wallpaper is larger than 2 MiB.')
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read the wallpaper.'))
    reader.readAsDataURL(file)
  })
  const wallpaper = wallpaperSchema.parse({ kind: 'custom', dataUrl })
  await checkWallpaper(wallpaper)
  return wallpaper
}
