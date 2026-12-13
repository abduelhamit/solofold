# Client Pages ship packed

A `client` Page is a Packed Page by default. Its content is compressed with deflate-raw, stored as base64, and unpacked at load by a `DecompressionStream` loader of about 300–450 B. The build keeps the packed version only if it is smaller in raw bytes. A Page opts out with `export const pack = false` in `page.tsx`. We pack because raw bytes are the size metric: a Page often travels without transport compression. In [Does a self-decompressing Page beat a plain Page in raw bytes?](https://github.com/abduelhamit/solofold/issues/4), packing cut raw bytes by 42% at 11 KB and by 56–57% at 143 KB and 1 MB.

The costs, accepted for `client` Pages only:

- **Over brotli, a Packed Page is 12–36% larger** than a plain one. Over gzip it's about even.
- **Without JavaScript, the Page is blank.** A `client` Page is blank without JS anyway, so it loses nothing.
- **Comment-stripping sanitizers and Trusted Types break it.**
- **Decoding takes about 8–15 ms per MB** on desktop.

`static` and `hydrate` Pages are never packed. Their prerendered markup exists to show without JS, and packing would hide it.

## Considered Options

- **Raw bytes in a windows-1252 document:** cuts a further 10–12 points, but breaks silently when a server or host forces UTF-8.
- **Opt-in only:** leaves the main size win unused on the default Render mode.
- **Never:** optimizes for brotli, which isn't the metric.

## Consequences

- Packing is the last build stage. Check tests the packed artifact, and the Author reads source, never `dist/page.html`.
