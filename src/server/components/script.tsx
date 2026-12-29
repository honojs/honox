import type { Manifest } from 'vite'
import { getManifestEntry } from '../utils/manifest.js'
import { ensureTrailngSlash } from '../utils/path.js'
import { HasIslands } from './has-islands.js'

type Options = {
  src: string
  async?: boolean
  always?: boolean
  prod?: boolean
  manifest?: Manifest
  nonce?: string
}

// oxlint-disable-next-line typescript/no-explicit-any
export const Script = (options: Options): any => {
  const src = options.src
  if (options.prod ?? import.meta.env.PROD) {
    const scriptInManifest = getManifestEntry(src, options.manifest, 'Script')
    if (scriptInManifest) {
      const script = (
        <script
          type='module'
          async={!!options.async}
          src={`${ensureTrailngSlash(import.meta.env.BASE_URL)}${scriptInManifest.file}`}
          nonce={options.nonce}
        ></script>
      )
      return options.always ? script : <HasIslands>{script}</HasIslands>
    }
    return <></>
  } else {
    return <script type='module' async={!!options.async} src={src} nonce={options.nonce}></script>
  }
}
