import type { Manifest, ManifestChunk } from 'vite'

const warnedMessages = new Set<string>()

const warnOnce = (message: string): void => {
  if (warnedMessages.has(message)) {
    return
  }
  warnedMessages.add(message)
  console.warn(message)
}

export const getManifestEntry = (
  path: string,
  manifest: Manifest | undefined,
  component: 'Link' | 'Script'
): ManifestChunk | undefined => {
  if (!manifest) {
    const MANIFEST = import.meta.glob<{ default: Manifest }>('/dist/.vite/manifest.json', {
      eager: true,
    })
    manifest = Object.values(MANIFEST).find((manifestFile) => manifestFile['default'])?.default
  }
  if (!manifest) {
    warnOnce(
      `[honox] <${component}> did not render: /dist/.vite/manifest.json was not found. ` +
        'Run the client build first. ' +
        'If you changed build.outDir, pass the manifest with the manifest prop.'
    )
    return
  }
  const entry = manifest[path.replace(/^\//, '')]
  if (!entry) {
    warnOnce(
      `[honox] <${component}> did not render: "${path}" is not in the client build manifest.`
    )
  }
  return entry
}
