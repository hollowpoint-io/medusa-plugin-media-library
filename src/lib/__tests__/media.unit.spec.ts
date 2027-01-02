import {
  performDeleteMediaAsset,
  restoreMediaAsset,
  type MediaAssetRecord,
} from "../delete-media-asset"
import { performUpsertMediaAssets, type MediaWriter } from "../upsert-media-assets"
import {
  MAX_FOLDER_LENGTH,
  buildMimePrefixPattern,
  escapeLikePattern,
  isAllowedMediaUrl,
  parseMediaPagination,
  validateMediaAssets,
} from "../validation"

function mockWriter(
  existing: { id: string; url: string }[] = []
): MediaWriter & { created: unknown[]; updated: unknown[]; deleted: string[] } {
  const created: unknown[] = []
  const updated: unknown[] = []
  const deleted: string[] = []
  return {
    created,
    updated,
    deleted,
    listMediaAssets: async () => existing as any,
    createMediaAssets: async (rows) => {
      created.push(...rows)
      return rows.map((r, i) => ({ id: `new_${i}`, ...r }))
    },
    updateMediaAssets: async (rows) => {
      updated.push(...rows)
    },
    deleteMediaAssets: async (ids) => {
      deleted.push(...ids)
    },
  }
}

describe("performUpsertMediaAssets", () => {
  it("is idempotent by URL", async () => {
    const service = mockWriter([{ id: "m1", url: "https://cdn.example.com/a.png" }])
    const result = await performUpsertMediaAssets(service, [
      { url: "https://cdn.example.com/a.png", filename: "a.png", alt: "logo" },
      { url: "https://cdn.example.com/b.png", filename: "b.png" },
    ])
    expect(result).toMatchObject({ created: 1, updated: 1 })
    expect(result.createdIds).toEqual(["new_0"])
  })
  it("stores video mime_type and folder metadata", async () => {
    const service = mockWriter([])
    const result = await performUpsertMediaAssets(service, [
      {
        url: "https://cdn.example.com/roast.mp4",
        filename: "roast.mp4",
        mime_type: "video/mp4",
        folder: "products",
        role: "product_video",
      },
    ])
    expect(result).toMatchObject({ created: 1, updated: 0 })
    expect(service.created[0]).toMatchObject({
      mime_type: "video/mp4",
      folder: "products",
      role: "product_video",
    })
  })
})

describe("performDeleteMediaAsset", () => {
  it("returns the previous row so compensation can restore it", async () => {
    const previous: MediaAssetRecord = {
      id: "m1",
      url: "https://cdn.example.com/a.png",
      filename: "a.png",
    }
    const service = {
      retrieveMediaAsset: async () => previous,
      deleteMediaAssets: jest.fn().mockResolvedValue(undefined),
      createMediaAssets: jest.fn().mockResolvedValue(undefined),
    }

    const result = await performDeleteMediaAsset(service, "m1")
    expect(result.previous).toEqual(previous)
    expect(service.deleteMediaAssets).toHaveBeenCalledWith("m1")

    await restoreMediaAsset(service, result.previous)
    expect(service.createMediaAssets).toHaveBeenCalledWith(previous)
  })
})

describe("media validation and pagination", () => {
  it("clamps invalid, negative, and oversized limit/offset values", () => {
    expect(parseMediaPagination({})).toEqual({ take: 200, skip: 0 })
    expect(parseMediaPagination({ limit: "NaN", offset: "-5" })).toEqual({
      take: 200,
      skip: 0,
    })
    expect(parseMediaPagination({ limit: "99999", offset: "20" })).toEqual({
      take: 500,
      skip: 20,
    })
  })

  it("rejects unsafe URL schemes and deduplicates same-batch URLs", () => {
    expect(isAllowedMediaUrl("https://cdn.example.com/hero.webp")).toBe(true)
    expect(isAllowedMediaUrl("/uploads/hero.webp")).toBe(true)
    expect(isAllowedMediaUrl("javascript:alert(1)")).toBe(false)
    expect(isAllowedMediaUrl("data:image/svg+xml,<svg/>")).toBe(false)
    expect(isAllowedMediaUrl("//evil.example/a.png")).toBe(false)

    const bad = validateMediaAssets([
      { url: "javascript:alert(1)", filename: "x.png" },
    ])
    expect("error" in bad).toBe(true)

    const deduped = validateMediaAssets([
      { url: "https://cdn.example.com/a.png", filename: "a.png", alt: "old" },
      { url: "https://cdn.example.com/a.png", filename: "a.png", alt: "new" },
    ])
    expect("assets" in deduped && deduped.assets).toEqual([
      { url: "https://cdn.example.com/a.png", filename: "a.png", alt: "new" },
    ])
  })

  it("keeps a trimmed folder and rejects folders over the length limit", () => {
    const ok = validateMediaAssets([
      { url: "https://cdn.example.com/a.mp4", filename: "a.mp4", folder: "  banners  " },
      { url: "https://cdn.example.com/b.png", filename: "b.png", folder: "   " },
    ])
    expect("assets" in ok && ok.assets).toEqual([
      { url: "https://cdn.example.com/a.mp4", filename: "a.mp4", folder: "banners" },
      { url: "https://cdn.example.com/b.png", filename: "b.png", folder: null },
    ])

    const tooLong = validateMediaAssets([
      {
        url: "https://cdn.example.com/c.png",
        filename: "c.png",
        folder: "x".repeat(MAX_FOLDER_LENGTH + 1),
      },
    ])
    expect("error" in tooLong).toBe(true)

    const wrongType = validateMediaAssets([
      { url: "https://cdn.example.com/d.png", filename: "d.png", folder: 5 },
    ])
    expect("error" in wrongType).toBe(true)
  })

  it("escapes LIKE wildcards in the mime_prefix filter", () => {
    expect(escapeLikePattern("100%_\\")).toBe("100\\%\\_\\\\")
    expect(buildMimePrefixPattern("video/")).toBe("video/%")
    expect(buildMimePrefixPattern(" image/ ")).toBe("image/%")
    expect(buildMimePrefixPattern("%")).toBe("\\%%")
    expect(buildMimePrefixPattern("a_b")).toBe("a\\_b%")
    expect(buildMimePrefixPattern("")).toBeUndefined()
    expect(buildMimePrefixPattern("x".repeat(65))).toBeUndefined()
    expect(buildMimePrefixPattern(["image/"])).toBeUndefined()
    expect(buildMimePrefixPattern(undefined)).toBeUndefined()
  })
})
