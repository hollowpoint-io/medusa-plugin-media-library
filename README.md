# @hollowpoint/medusa-plugin-media-library

A browsable media library for [Medusa](https://medusajs.com) v2. The File Module uploads to storage but keeps no browsable record — this plugin is that record.

Authored by Billy Mahmood. Maintained by [Hollowpoint](https://hollowpoint.io). MIT licensed.

> Migrating from the legacy `@hollowpoint-io/medusa-plugin-media-library@0.1.0` package? Replace the package name with `@hollowpoint/medusa-plugin-media-library` in `package.json` and `medusa-config.ts`. Database table `media_asset` is unchanged.

## Install

```bash
npm install @hollowpoint/medusa-plugin-media-library
```

```ts
// medusa-config.ts
module.exports = defineConfig({
  plugins: [
    {
      resolve: "@hollowpoint/medusa-plugin-media-library",
      options: {},
    },
  ],
})
```

Then run migrations:

```bash
npx medusa db:migrate
```

Built and tested against Medusa `>=2.17 <3`. Works with whichever File Module provider your Medusa app is configured to use (S3, R2, local, etc.).

### Medusa Admin Vite Dedupe (npm 10+)

If your Medusa host uses npm 10+ and Admin plugin pages throw `No QueryClient set`, add `resolve.dedupe` under `admin.vite` in `medusa-config.ts` so Vite shares `@medusajs/dashboard`'s single React Query context:

```ts
admin: {
  vite: () => ({
    resolve: {
      dedupe: [
        "react",
        "react-dom",
        "react-router",
        "react-router-dom",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
  }),
},
```

## What you get

- Admin page **Media Library** — filter by type, folder and role, upload images, video and 3D models (`.glb` / `.gltf`) via Medusa's File Module with alt text, folder and role, copy URL, edit metadata
- Registry keyed uniquely by URL (re-registering updates metadata idempotently)
- **Deleting a library row never deletes the stored file**, so existing references keep working
- Note: the registry records assets uploaded through the Media Library UI or registered via `POST /admin/media`; it does not automatically index unrelated File Module uploads

## API

| Method | Path | Notes |
|---|---|---|
| `GET` | `/admin/media` | `?role=&folder=&source=&mime_prefix=&limit=&offset=` (`limit` clamped to `1..500`, default `200`; `mime_prefix` max 64 chars, e.g. `video/`) |
| `GET` | `/admin/media/folders` | distinct folders with asset counts: `{ folders: [{ name, count }] }` |
| `POST` | `/admin/media` | `{ assets: [{ url, filename, mime_type?, role?, folder?, source?, alt? }] }` (max `200` per request; `http(s):` or root-relative URLs only) |
| `DELETE` | `/admin/media/:id` | registry only |

`source` is `theme` \| `content` \| `upload`.

## Develop

```bash
npm install
npm test
npm run build
npm run dev
```

## Built & Maintained by Hollow Point

Built and maintained by **[Hollow Point](https://hollowpoint.io/?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=media-library)** — a UK ecommerce engineering consultancy and **[Official Medusa Expert](https://medusajs.com/experts/hollowpoint-io)**.

We extract and open-source these MIT Medusa.js v2 plugins from real Shopify-to-Medusa.js builds so engineering teams do not have to rebuild core commerce primitives from scratch.

**Need engineering help on a live Medusa.js store?**

- **Shopify-to-Medusa.js migrations:** full data migration (products, customers, order history, redirects, and content), custom Next.js storefronts, and Medusa Cloud deployment — [Ecommerce Migrations](https://hollowpoint.io/ecommerce-migration?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=media-library)
- **Custom MedusaJS plugins & integrations:** ERPs, fulfilment and WMS, custom payment gateways, B2B/wholesale workflows, and ongoing upgrade retainers — [MedusaJS Development](https://hollowpoint.io/medusa-development?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=media-library)
- **Browse all 11 MIT plugins & live Medusa Admin screenshots:** [hollowpoint.io/medusa-plugins](https://hollowpoint.io/medusa-plugins?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=media-library)

**Get in touch:** email [hi@hollowpoint.io](mailto:hi@hollowpoint.io) or book a scoping call at [hollowpoint.io/contact](https://hollowpoint.io/contact?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=media-library).

## License

MIT. See [LICENSE](./LICENSE).
