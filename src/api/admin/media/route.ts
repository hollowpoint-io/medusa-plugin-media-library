import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  MAX_FOLDER_LENGTH,
  buildMimePrefixPattern,
  parseMediaPagination,
  validateMediaAssets,
} from "../../../lib/validation"
import { MEDIA_MODULE } from "../../../modules/media"
import type MediaModuleService from "../../../modules/media/service"
import { upsertMediaAssetsWorkflow } from "../../../workflows/upsert-media-assets"
import type { MediaAssetInput } from "../../../workflows/steps/upsert-media-assets"

const ALLOWED_SOURCES = new Set(["theme", "content", "upload"])

/**
 * GET /admin/media — list the media library.
 * Optional filters: ?role=, ?folder=, ?source=, ?mime_prefix=, ?limit=, ?offset=.
 */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const service = req.scope.resolve<MediaModuleService>(MEDIA_MODULE)

  const { role, folder, source, mime_prefix, limit, offset } =
    req.query as Record<string, string>
  const filters: Record<string, unknown> = {}
  if (typeof role === "string" && role.trim()) {
    filters.role = role.trim().slice(0, 128)
  }
  if (typeof folder === "string" && folder.trim()) {
    filters.folder = folder.trim().slice(0, MAX_FOLDER_LENGTH)
  }
  if (typeof source === "string" && ALLOWED_SOURCES.has(source)) {
    filters.source = source
  }
  const mimePattern = buildMimePrefixPattern(mime_prefix)
  if (mimePattern) {
    filters.mime_type = { $ilike: mimePattern }
  }

  const { take, skip } = parseMediaPagination({ limit, offset })

  const [media_assets, count] = await service.listAndCountMediaAssets(filters, {
    take,
    skip,
    order: { source: "ASC", role: "ASC", filename: "ASC" },
  })

  return res.json({ media_assets, count, limit: take, offset: skip })
}

type RegisterBody = { assets?: MediaAssetInput[] }

/**
 * POST /admin/media — register one or more assets (idempotent by URL).
 */
export async function POST(
  req: AuthenticatedMedusaRequest<RegisterBody>,
  res: MedusaResponse
) {
  const validated = validateMediaAssets(req.body?.assets)

  if ("error" in validated) {
    return res.status(400).json({ error: validated.error })
  }

  const { result } = await upsertMediaAssetsWorkflow(req.scope).run({
    input: { assets: validated.assets },
  })

  return res.json(result)
}
