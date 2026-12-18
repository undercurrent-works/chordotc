# Reown AppKit (WalletConnect), self-hosted

The desk loads this only when someone picks WalletConnect. Version pinned: `@reown/appkit@1.8.24` and
`@reown/appkit-adapter-ethers@1.8.24` (released 16 Sep 2026), wallets only (no email or social logins, no swaps,
on-ramp, send or analytics).

Rebuild (from an empty folder with `SOURCE-entry.js.txt` saved as `entry.js`):

```
npm i @reown/appkit@1.8.24 @reown/appkit-adapter-ethers@1.8.24 ethers@6.13.4 esbuild
npx esbuild entry.js --bundle --format=esm --splitting --minify --target=es2020 --outdir=out --entry-names=appkit --chunk-names=c-[hash] --legal-comments=none
```

Then copy `out/*.js` into `1.8.24/`. For a new version, use a new folder so old pages never mix versions.
The Reown project id is a public client id, locked to chordotc.com in the Reown dashboard.
