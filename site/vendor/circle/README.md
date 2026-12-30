# Circle's Borrow Kit, self-hosted

Only `/crescent/borrow/` uses this, and only when someone is about to sign. That page isn't open yet. Version pinned:
`@circle-fin/borrow-kit@1.3.6` with `@circle-fin/adapter-viem-v2@1.20.7` and `viem@2.58.16` (Apache-2.0 and MIT).

Rebuild (from an empty folder with `SOURCE-entry.js.txt` saved as `entry.js`):

```
npm i @circle-fin/borrow-kit@1.3.6 @circle-fin/adapter-viem-v2@1.20.7 viem@2.58.16 esbuild@0.24.2
npx esbuild entry.js --bundle --minify --format=esm --platform=browser --target=es2020 --outfile=borrow-kit.js --legal-comments=none --define:process.env.NODE_ENV='"production"'
```

For a new version, use a new folder and run the page's checks again (`site/crescent/borrow/guard.js` opens every transaction the
kit makes, so a kit that builds them differently is refused until the guard is updated on purpose).
