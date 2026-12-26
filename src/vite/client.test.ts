// @vitest-environment node
import { createBuilder } from 'vite'
import type { ConfigEnv, Plugin, UserConfig } from 'vite'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import client, { clientEnvironment } from './client'
import honox from './index'

type ConfigHook = (
  this: { meta?: { viteVersion?: string; rolldownVersion?: string } } | void,
  config: UserConfig,
  env: ConfigEnv
) => UserConfig & { oxc?: { jsx?: { importSource?: string } } }

const getConfigHook = (plugin: Plugin): ConfigHook => {
  return plugin.config as unknown as ConfigHook
}

describe('honox-vite-client', () => {
  it('Should apply only during client build', () => {
    const plugin = client()
    const apply = plugin.apply as (config: UserConfig, env: ConfigEnv) => boolean

    expect(apply({}, { command: 'build', mode: 'client' })).toBe(true)
    expect(apply({}, { command: 'build', mode: 'ssr' })).toBe(false)
    expect(apply({}, { command: 'serve', mode: 'client' })).toBe(false)
    expect(apply({}, { command: 'serve', mode: 'development' })).toBe(false)
  })

  it('Should use esbuild config when rolldownVersion is absent (Vite 5)', () => {
    const plugin = client()
    const configHook = getConfigHook(plugin)

    const result = configHook.call(undefined, {}, { command: 'build', mode: 'client' })

    expect(result).toEqual({
      build: {
        rollupOptions: {
          input: ['/app/client.ts'],
        },
        assetsDir: 'static',
        manifest: true,
      },
      esbuild: {
        jsxImportSource: 'hono/jsx/dom',
      },
    })
    expect('oxc' in result).toBe(false)
  })

  it('Should use esbuild config when meta has no rolldownVersion (Vite 6/7)', () => {
    const plugin = client()
    const configHook = getConfigHook(plugin)

    const result = configHook.call(
      { meta: { viteVersion: '7.0.0' } },
      {},
      { command: 'build', mode: 'client' }
    )

    expect(result.esbuild).toEqual({ jsxImportSource: 'hono/jsx/dom' })
    expect('oxc' in result).toBe(false)
  })

  it('Should use oxc config when meta.rolldownVersion is present (Vite 8+)', () => {
    const plugin = client()
    const configHook = getConfigHook(plugin)

    const result = configHook.call(
      { meta: { viteVersion: '8.4.0', rolldownVersion: '1.3.4' } },
      {},
      { command: 'build', mode: 'client' }
    )

    expect(result).toEqual({
      build: {
        rollupOptions: {
          input: ['/app/client.ts'],
        },
        assetsDir: 'static',
        manifest: true,
      },
      oxc: {
        jsx: {
          importSource: 'hono/jsx/dom',
        },
      },
    })
    expect('esbuild' in result).toBe(false)
  })

  it('Should forward custom options in both esbuild and oxc modes', () => {
    const plugin = client({
      jsxImportSource: 'react',
      assetsDir: 'assets',
      input: ['/src/client.tsx'],
    })
    const configHook = getConfigHook(plugin)

    const legacy = configHook.call(undefined, {}, { command: 'build', mode: 'client' })
    expect(legacy).toEqual({
      build: {
        rollupOptions: {
          input: ['/src/client.tsx'],
        },
        assetsDir: 'assets',
        manifest: true,
      },
      esbuild: {
        jsxImportSource: 'react',
      },
    })

    const vite8 = configHook.call(
      { meta: { rolldownVersion: '1.0.0' } },
      {},
      { command: 'build', mode: 'client' }
    )
    expect(vite8).toEqual({
      build: {
        rollupOptions: {
          input: ['/src/client.tsx'],
        },
        assetsDir: 'assets',
        manifest: true,
      },
      oxc: {
        jsx: {
          importSource: 'react',
        },
      },
    })
  })
})

describe('honox-vite-client-environment (single vite build)', () => {
  let tmpDir: string

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'honox-single-build-'))
  })

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true })
  })

  const createFixture = async (files: Record<string, string>) => {
    for (const [relPath, content] of Object.entries(files)) {
      const fullPath = path.join(tmpDir, relPath)
      await fs.mkdir(path.dirname(fullPath), { recursive: true })
      await fs.writeFile(fullPath, content)
    }
  }

  const honoxAliasPlugin = (): Plugin => {
    const repoRoot = path.resolve(__dirname, '../..')
    const honoRoot = path.join(repoRoot, 'node_modules/hono')
    return {
      name: 'test-honox-aliases',
      config: () => ({
        resolve: {
          alias: [
            { find: 'honox/server', replacement: path.join(repoRoot, 'src/server/index.ts') },
            { find: 'honox/client', replacement: path.join(repoRoot, 'src/client/index.ts') },
            { find: 'honox/factory', replacement: path.join(repoRoot, 'src/factory/index.ts') },
            {
              find: 'honox/vite/components',
              replacement: path.join(repoRoot, 'src/vite/components/index.ts'),
            },
            {
              find: 'hono/jsx/dom/jsx-dev-runtime',
              replacement: path.join(honoRoot, 'dist/jsx/dom/jsx-dev-runtime.js'),
            },
            {
              find: 'hono/jsx/dom/jsx-runtime',
              replacement: path.join(honoRoot, 'dist/jsx/dom/jsx-runtime.js'),
            },
            {
              find: 'hono/jsx/jsx-dev-runtime',
              replacement: path.join(honoRoot, 'dist/jsx/jsx-dev-runtime.js'),
            },
            {
              find: 'hono/jsx/jsx-runtime',
              replacement: path.join(honoRoot, 'dist/jsx/jsx-runtime.js'),
            },
            { find: 'hono/jsx/dom', replacement: path.join(honoRoot, 'dist/jsx/dom/index.js') },
            {
              find: 'hono/jsx-renderer',
              replacement: path.join(honoRoot, 'dist/middleware/jsx-renderer/index.js'),
            },
            { find: 'hono/jsx', replacement: path.join(honoRoot, 'dist/jsx/index.js') },
            {
              find: 'hono/factory',
              replacement: path.join(honoRoot, 'dist/helper/factory/index.js'),
            },
            { find: 'hono', replacement: path.join(honoRoot, 'dist/index.js') },
          ],
        },
      }),
    }
  }

  const createMockLegacyViteBuild = (onLoadOutDir?: (entries: string[]) => void): Plugin => {
    const virtualId = 'virtual:build-entry-module'
    const resolvedId = '\0' + virtualId
    return {
      name: '@hono/vite-build',
      apply: (_config, { command, mode }) => command === 'build' && mode !== 'client',
      resolveId(id) {
        if (id === virtualId) {
          return resolvedId
        }
      },
      async load(id) {
        if (id === resolvedId) {
          let entries: string[] = []
          try {
            entries = await fs.readdir(path.join(tmpDir, 'dist'))
          } catch {}
          onLoadOutDir?.(entries)
          return `import app from '/app/server.ts'; export default app;`
        }
      },
      config() {
        return {
          ssr: {
            external: [],
            noExternal: true,
            target: 'webworker',
          },
          build: {
            outDir: './dist',
            emptyOutDir: false,
            minify: false,
            ssr: true,
            rollupOptions: {
              external: ['node:async_hooks', /^node:/],
              input: virtualId,
              output: {
                entryFileNames: 'index.js',
              },
            },
          },
        }
      },
    }
  }

  it('Should stay inactive on Vite 5 or when no server build is configured', () => {
    const [envPlugin] = clientEnvironment({ input: ['/app/client.ts'] })
    const configHook = (
      envPlugin.config as {
        handler: (
          this: { meta?: { viteVersion?: string } } | void,
          config: UserConfig,
          env: ConfigEnv
        ) => unknown
      }
    ).handler

    expect(
      configHook.call(
        { meta: { viteVersion: '5.4.0' } },
        { build: { ssr: true } },
        { command: 'build', mode: 'production' }
      )
    ).toBeUndefined()

    expect(
      configHook.call(
        { meta: { viteVersion: '8.4.0' } },
        {},
        { command: 'build', mode: 'production' }
      )
    ).toBeUndefined()
  })

  it('Should build client and SSR bundles in a single vite build with legacy @hono/vite-build', async () => {
    await createFixture({
      'package.json': JSON.stringify({ type: 'module' }),
      'tsconfig.json': JSON.stringify({
        compilerOptions: {
          jsx: 'react-jsx',
          jsxImportSource: 'hono/jsx',
        },
      }),
      'app/islands/counter.tsx': `
        import { useState } from 'hono/jsx'
        export default function Counter() {
          const [count, setCount] = useState(0)
          return <button onClick={() => setCount(count + 1)}>Count: {count}</button>
        }
      `,
      'app/client.ts': `
        import { createClient } from 'honox/client'
        createClient()
      `,
      'app/style.css': 'body { color: #111; }',
      'app/routes/_renderer.tsx': `
        import { jsxRenderer } from 'hono/jsx-renderer'
        import { Link, Script } from 'honox/server'
        export default jsxRenderer(({ children }) => (
          <html>
            <head>
              <Link href='/app/style.css' rel='stylesheet' />
              <Script src='/app/client.ts' />
            </head>
            <body>{children}</body>
          </html>
        ))
      `,
      'app/routes/index.tsx': `
        import { createRoute } from 'honox/factory'
        import Counter from '../islands/counter'
        export default createRoute((c) => c.render(<main><Counter /></main>))
      `,
      'app/server.ts': `
        import { createApp } from 'honox/server'
        export default createApp()
      `,
    })

    const prevNodeEnv = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    let distEntriesDuringSsr: string[] = []
    try {
      const builder = await createBuilder(
        {
          root: tmpDir,
          mode: 'production',
          configFile: false,
          logLevel: 'silent',
          plugins: [
            honoxAliasPlugin(),
            honox({
              client: {
                input: ['/app/client.ts', '/app/style.css'],
              },
            }),
            createMockLegacyViteBuild((entries) => {
              distEntriesDuringSsr = entries
            }),
          ],
        },
        null
      )
      await builder.buildApp()
    } finally {
      process.env.NODE_ENV = prevNodeEnv
    }

    const manifestPath = path.join(tmpDir, 'dist/.vite/manifest.json')
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8')) as Record<
      string,
      { file: string }
    >
    expect(manifest['app/client.ts']?.file).toMatch(/^static\/client-.*\.js$/)
    expect(manifest['app/style.css']?.file).toMatch(/^static\/style-.*\.css$/)
    expect(distEntriesDuringSsr).toContain('static')

    const clientBundle = await fs.readFile(
      path.join(tmpDir, 'dist', manifest['app/client.ts'].file),
      'utf8'
    )
    expect(clientBundle).not.toContain('honox-island')

    // Verify client island chunk compiled JSX with hono/jsx/dom and tree-shook HonoXIsland
    const islandChunkEntry = manifest['app/islands/counter.tsx']
    expect(islandChunkEntry?.file).toMatch(/^static\/counter-.*\.js$/)
    const islandChunk = await fs.readFile(path.join(tmpDir, 'dist', islandChunkEntry.file), 'utf8')
    expect(islandChunk).not.toContain('HonoXIsland')
    expect(islandChunk).toContain('CounterOriginal')

    const serverEntryUrl = pathToFileURL(path.join(tmpDir, 'dist/index.js')).href
    const mod = (await import(/* @vite-ignore */ serverEntryUrl)) as {
      default: { request: (path: string) => Promise<Response> }
    }
    const res = await mod.default.request('/')
    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).toContain(
      `<script type="module" src="/${manifest['app/client.ts'].file}"></script>`
    )
    expect(html).toContain(`<link href="/${manifest['app/style.css'].file}" rel="stylesheet"/>`)
    expect(html).toContain('component-name="/app/islands/counter.tsx"')
  })

  it('Should build client before server when using an Environment API server plugin', async () => {
    await createFixture({
      'package.json': JSON.stringify({ type: 'module' }),
      'tsconfig.json': JSON.stringify({
        compilerOptions: { jsx: 'react-jsx', jsxImportSource: 'hono/jsx' },
      }),
      'app/client.ts': 'console.log("client")',
      'app/server.ts': 'export default { fetch: () => new Response("ok") }',
    })

    const buildOrder: string[] = []
    const envApiServerPlugin: Plugin = {
      name: 'mock-env-api-server',
      config: () => ({
        builder: {},
        environments: {
          ssr: {
            build: {
              outDir: './dist',
              emptyOutDir: false,
              ssr: true,
              minify: false,
              rollupOptions: {
                input: '/app/server.ts',
                output: { entryFileNames: 'index.js' },
              },
            },
          },
        },
      }),
      buildStart() {
        buildOrder.push(this.environment.name)
      },
    }

    const builder = await createBuilder(
      {
        root: tmpDir,
        mode: 'production',
        configFile: false,
        logLevel: 'silent',
        plugins: [honox(), envApiServerPlugin],
      },
      null
    )
    await builder.buildApp()

    expect(buildOrder).toEqual(['client', 'ssr'])
    const manifest = JSON.parse(
      await fs.readFile(path.join(tmpDir, 'dist/.vite/manifest.json'), 'utf8')
    )
    expect(manifest['app/client.ts']?.file).toMatch(/^static\/client-.*\.js$/)
  })

  it('Should skip client build for server-only apps without /app/client.ts', async () => {
    await createFixture({
      'package.json': JSON.stringify({ type: 'module' }),
      'tsconfig.json': JSON.stringify({
        compilerOptions: { jsx: 'react-jsx', jsxImportSource: 'hono/jsx' },
      }),
      'app/server.ts': 'export default { fetch: () => new Response("server-only") }',
    })

    const builder = await createBuilder(
      {
        root: tmpDir,
        mode: 'production',
        configFile: false,
        logLevel: 'silent',
        plugins: [honox(), createMockLegacyViteBuild()],
      },
      null
    )
    await builder.buildApp()

    await expect(fs.access(path.join(tmpDir, 'dist/index.js'))).resolves.toBeUndefined()
    await expect(fs.access(path.join(tmpDir, 'dist/.vite/manifest.json'))).rejects.toThrow()
  })

  it('Should skip client build when client: false is passed', async () => {
    await createFixture({
      'app/client.ts': 'console.log("should-not-build")',
      'app/server.ts': 'export default { fetch: () => new Response("no-client") }',
    })

    const builder = await createBuilder(
      {
        root: tmpDir,
        mode: 'production',
        configFile: false,
        logLevel: 'silent',
        plugins: [honox({ client: false }), createMockLegacyViteBuild()],
      },
      null
    )
    await builder.buildApp()

    await expect(fs.access(path.join(tmpDir, 'dist/index.js'))).resolves.toBeUndefined()
    await expect(fs.access(path.join(tmpDir, 'dist/.vite/manifest.json'))).rejects.toThrow()
  })

  it('Should preserve non-Hono jsxImportSource from tsconfig.json in client build', async () => {
    await createFixture({
      'package.json': JSON.stringify({ type: 'module' }),
      'tsconfig.json': JSON.stringify({
        compilerOptions: { jsx: 'react-jsx', jsxImportSource: 'custom-jsx' },
      }),
      'app/islands/box.tsx': 'export default function Box() { return <div /> }',
      'app/client.ts': 'import Box from "./islands/box"; console.log(Box)',
      'app/server.ts': 'export default { fetch: () => new Response("ok") }',
    })

    const builder = await createBuilder(
      {
        root: tmpDir,
        mode: 'production',
        configFile: false,
        logLevel: 'silent',
        environments: {
          client: {
            build: {
              minify: false,
              rollupOptions: {
                external: [/^custom-jsx/, /^hono/],
              },
            },
          },
          ssr: {
            build: {
              outDir: './dist',
              emptyOutDir: false,
              ssr: true,
              minify: false,
              rollupOptions: {
                input: '/app/server.ts',
                output: { entryFileNames: 'index.js' },
              },
            },
          },
        },
        plugins: [honox({ islands: false })],
      },
      null
    )
    await builder.buildApp()

    const manifest = JSON.parse(
      await fs.readFile(path.join(tmpDir, 'dist/.vite/manifest.json'), 'utf8')
    ) as Record<string, { file: string }>
    const clientBundle = await fs.readFile(
      path.join(tmpDir, 'dist', manifest['app/client.ts'].file),
      'utf8'
    )
    expect(clientBundle).toMatch(/custom-jsx\/jsx-(?:dev-)?runtime/)
    expect(clientBundle).not.toContain('hono/jsx/dom')
  })
})
