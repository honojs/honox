import type { FC } from 'hono/jsx'
import type { JSX } from 'hono/jsx/jsx-runtime'
import type { Manifest } from 'vite'
import { ensureTrailngSlash } from '../utils/path.js'

type Options = { manifest?: Manifest; prod?: boolean } & JSX.IntrinsicElements['link']

export const Link: FC<Options> = (options) => {
  let { href, prod, manifest, ...rest } = options
  if (href) {
    if (prod ?? import.meta.env.PROD) {
      if (!manifest) {
        const MANIFEST = import.meta.glob<{ default: Manifest }>('/dist/.vite/manifest.json', {
          eager: true,
        })
        for (const [, manifestFile] of Object.entries(MANIFEST)) {
          if (manifestFile['default']) {
            manifest = manifestFile['default']
            break
          }
        }
      }
      if (manifest) {
        const assetInManifest = manifest[href.replace(/^\//, '')]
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
        console.warn(
          `[honox] <Link> did not render: "${href}" is not in the client build manifest.`
        )
      } else {
        console.warn(
          '[honox] <Link> did not render: could not find /dist/.vite/manifest.json. ' +
            'Make sure the client build runs before the server build.'
        )
      }
      return <></>
    } else {
      return <link href={href} {...rest}></link>
    }
  }

  return <link {...rest} />
}
