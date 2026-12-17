import { Link } from './link.js'
import { Script } from './script.js'

describe('Script', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should warn when the manifest has no entry for src', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const html = await Script({ src: '/app/client.ts', prod: true, manifest: {} }).toString()
    expect(html).toBe('')
    expect(warn).toHaveBeenCalledWith(
      '[honox] <Script> did not render: "/app/client.ts" is not in the client build manifest.'
    )
  })

  it('should warn only once for the same missing entry', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await Script({ src: '/app/once.ts', prod: true, manifest: {} }).toString()
    await Script({ src: '/app/once.ts', prod: true, manifest: {} }).toString()
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('should warn when the manifest cannot be found', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const html = await Script({ src: '/app/client.ts', prod: true }).toString()
    expect(html).toBe('')
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('/dist/.vite/manifest.json was not found')
    )
  })

  it('should not warn when the manifest has an entry for src', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const manifest = { 'app/client.ts': { file: 'assets/client.js', src: 'app/client.ts' } }
    const element = Script({ src: '/app/client.ts', prod: true, manifest })
    expect(element).toBeTruthy()
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('Link', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should warn when the manifest has no entry for href', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const html = await Link({ href: '/app/style.css', prod: true, manifest: {} })?.toString()
    expect(html).toBe('')
    expect(warn).toHaveBeenCalledWith(
      '[honox] <Link> did not render: "/app/style.css" is not in the client build manifest.'
    )
  })

  it('should warn when the manifest cannot be found', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const html = await Link({ href: '/app/style.css', prod: true })?.toString()
    expect(html).toBe('')
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('/dist/.vite/manifest.json was not found')
    )
  })
})
