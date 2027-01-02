import { MedusaError } from "@medusajs/framework/utils"
import type { MediaAssetInput } from "./upsert-media-assets"

const ALLOWED_SOURCES = new Set(["theme", "content", "upload"])
const MAX_BATCH_SIZE = 200
const MAX_LIMIT = 500
const DEFAULT_LIMIT = 200
export const MAX_FOLDER_LENGTH = 128
const MAX_MIME_PREFIX_LENGTH = 64

/**
 * Escape `%`, `_` and the escape character itself so user input is matched
 * literally inside a LIKE / ILIKE pattern (PostgreSQL's default escape is `\`).
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`)
}

/**
 * Turn the `?mime_prefix=` query value into a safe `$ilike` pattern, or
 * `undefined` when it is missing, empty, not a string or too long.
 */
export function buildMimePrefixPattern(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined
  const prefix = raw.trim()
  if (!prefix || prefix.length > MAX_MIME_PREFIX_LENGTH) return undefined
  return `${escapeLikePattern(prefix)}%`
}

export function parseMediaPagination(query: {
  limit?: unknown
  offset?: unknown
}): { take: number; skip: number } {
  const rawLimit =
    typeof query.limit === "string" ? Number.parseInt(query.limit, 10) : NaN
  const rawOffset =
    typeof query.offset === "string" ? Number.parseInt(query.offset, 10) : NaN

  const take =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(rawLimit, MAX_LIMIT)
      : DEFAULT_LIMIT
  const skip = Number.isFinite(rawOffset) && rawOffset >= 0 ? rawOffset : 0

  return { take, skip }
}

export function isAllowedMediaUrl(raw: string): boolean {
  const url = raw.trim()
  if (!url || url.length > 2048 || /[\x00-\x20\x7f]/.test(url)) {
    return false
  }
  if (url.startsWith("/") && !url.startsWith("//")) {
    return true
  }
  try {
    const parsed = new URL(url)
    return parsed.protocol === "https:" || parsed.protocol === "http:"
  } catch {
    return false
  }
}

function cleanOptionalText(
  value: unknown,
  maxLength: number,
  field: string
): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null) return null
  if (typeof value !== "string") {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `${field} must be a string`)
  }
  const trimmed = value.trim()
  if (trimmed.length > maxLength) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `${field} exceeds ${maxLength} characters`
    )
  }
  return trimmed || null
}

export function validateMediaAssets(
  input: unknown
): { assets: MediaAssetInput[] } | { error: string } {
  if (!Array.isArray(input) || input.length === 0) {
    return { error: "assets[] required" }
  }
  if (input.length > MAX_BATCH_SIZE) {
    return { error: `At most ${MAX_BATCH_SIZE} assets may be registered per request` }
  }

  const byUrl = new Map<string, MediaAssetInput>()

  for (let i = 0; i < input.length; i++) {
    const row = input[i]
    if (!row || typeof row !== "object") {
      return { error: `assets[${i}] must be an object` }
    }
    const candidate = row as Record<string, unknown>

    if (typeof candidate.url !== "string" || !isAllowedMediaUrl(candidate.url)) {
      return {
        error: `assets[${i}].url must be an http(s) URL or root-relative path`,
      }
    }
    const url = candidate.url.trim()

    if (
      typeof candidate.filename !== "string" ||
      !candidate.filename.trim() ||
      candidate.filename.trim().length > 512
    ) {
      return { error: `assets[${i}].filename is required (max 512 chars)` }
    }
    const filename = candidate.filename.trim()

    let source: "theme" | "content" | "upload" | undefined
    if (candidate.source !== undefined) {
      if (
        typeof candidate.source !== "string" ||
        !ALLOWED_SOURCES.has(candidate.source)
      ) {
        return {
          error: `assets[${i}].source must be one of theme, content, upload`,
        }
      }
      source = candidate.source as "theme" | "content" | "upload"
    }

    try {
      const mime_type = cleanOptionalText(candidate.mime_type, 128, `assets[${i}].mime_type`)
      const role = cleanOptionalText(candidate.role, 128, `assets[${i}].role`)
      const folder = cleanOptionalText(
        candidate.folder,
        MAX_FOLDER_LENGTH,
        `assets[${i}].folder`
      )
      const alt = cleanOptionalText(candidate.alt, 500, `assets[${i}].alt`)

      byUrl.set(url, {
        url,
        filename,
        ...(mime_type !== undefined ? { mime_type } : {}),
        ...(role !== undefined ? { role } : {}),
        ...(folder !== undefined ? { folder } : {}),
        ...(source !== undefined ? { source } : {}),
        ...(alt !== undefined ? { alt } : {}),
      })
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : `Invalid assets[${i}]`,
      }
    }
  }

  return { assets: Array.from(byUrl.values()) }
}
