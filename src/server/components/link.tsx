import type { FC } from 'hono/jsx'
import type { JSX } from 'hono/jsx/jsx-runtime'
import type { Manifest } from 'vite'
import { getManifestEntry } from '../utils/manifest.js'
import { ensureTrailngSlash } from '../utils/path.js'

type Options = { manifest?: Manifest; prod?: boolean } & JSX.IntrinsicElements['link']

export const Link: FC<Options> = (options) => {
  const { href, prod, manifest, ...rest } = options
  if (href) {
    if (prod ?? import.meta.env.PROD) {
      const assetInManifest = getManifestEntry(href, manifest, 'Link')
      if (assetInManifest) {
        if (href.startsWith('/')) {
          return (
            <link
              href={`${ensureTrailngSlash(import.meta.env.BASE_URL)}${assetInManifest.file}`}
              {...rest}
            ></link>
          )
        }

        return <link href={assetInManifest.file} {...rest}></link>
      }
      return <></>
    } else {
      return <link href={href} {...rest}></link>
    }
  }

  return <link {...rest} />
}
