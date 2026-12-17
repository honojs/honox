import type { ConfigEnv, Plugin, UserConfig } from 'vite'
import client from './client'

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
