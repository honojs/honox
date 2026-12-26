import { parse as parseJsonc } from 'jsonc-parser'
import { version as viteVersion } from 'vite'
import type { Plugin, UserConfig } from 'vite'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

export type ClientOptions = {
  jsxImportSource?: string
  assetsDir?: string
  input?: string[]
}

const defaultOptions: Required<ClientOptions> = {
  jsxImportSource: 'hono/jsx/dom',
  assetsDir: 'static',
  input: ['/app/client.ts'],
}

type ConfigContext = {
  meta?: {
    viteVersion?: string
    rolldownVersion?: string
  }
}

type BundlerOptions = {
  input?: unknown
  output?: unknown
  external?: unknown
}

const getViteMajorVersion = (meta?: ConfigContext['meta']): number => {
  const version = meta?.viteVersion ?? viteVersion
  if (!version) {
    return 0
  }
  return Number.parseInt(version.split('.')[0], 10) || 0
}

const readTsConfigJsxImportSource = (root: string): string | undefined => {
  for (const file of ['deno.json', 'deno.jsonc', 'tsconfig.json']) {
    try {
      const raw = readFileSync(path.resolve(root, file), 'utf8')
      const parsed = parseJsonc(raw)
      const source = parsed?.compilerOptions?.jsxImportSource
      return typeof source === 'string' ? source : undefined
    } catch {}
  }
  return undefined
}

const isVirtualBuildEntryInput = (input: unknown): boolean => {
  if (typeof input === 'string') {
    return input.startsWith('virtual:build-entry-module')
  }
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    return Object.values(input).some(
      (v) => typeof v === 'string' && v.startsWith('virtual:build-entry-module')
    )
  }
  return false
}

const cleanInheritedServerBundlerOptions = (bundlerOptions: BundlerOptions | undefined): void => {
  if (!bundlerOptions) {
    return
  }
  if (isVirtualBuildEntryInput(bundlerOptions.input)) {
    delete bundlerOptions.input
    if (
      bundlerOptions.output &&
      !Array.isArray(bundlerOptions.output) &&
      typeof bundlerOptions.output === 'object'
    ) {
      delete (bundlerOptions.output as { entryFileNames?: unknown }).entryFileNames
    }
    if (Array.isArray(bundlerOptions.external)) {
      delete bundlerOptions.external
    }
  }
}

function client(options?: ClientOptions): Plugin {
  return {
    name: 'honox-vite-client',
    apply: (_config, { command, mode }) => {
      if (command === 'build' && mode === 'client') {
        return true
      }
      return false
    },
    config(this: ConfigContext | void) {
      const jsxImportSource = options?.jsxImportSource ?? defaultOptions.jsxImportSource
      const build = {
        rollupOptions: {
          input: options?.input ?? defaultOptions.input,
        },
        assetsDir: options?.assetsDir ?? defaultOptions.assetsDir,
        manifest: true,
      }

      if (this?.meta?.rolldownVersion) {
        return {
          build,
          oxc: {
            jsx: {
              importSource: jsxImportSource,
            },
          },
        } as Omit<UserConfig, 'plugins'>
      }

      return {
        build,
        esbuild: {
          jsxImportSource,
        },
      } as Omit<UserConfig, 'plugins'>
    },
  }
}

export function clientEnvironment(options?: ClientOptions): Plugin[] {
  let active = false
  let resolvedJsxImportSource: string | undefined

  const isSingleBuild = (
    _config: UserConfig,
    { command, mode }: { command: string; mode: string }
  ) => command === 'build' && mode !== 'client'

  return [
    {
      name: 'honox-vite-client-environment',
      sharedDuringBuild: true,
      apply: isSingleBuild,
      config: {
        order: 'post',
        handler(this: ConfigContext | void, config) {
          active = false
          resolvedJsxImportSource = undefined

          if (getViteMajorVersion(this?.meta) < 6) {
            return
          }

          const hasServerBuild = Boolean(
            config.build?.ssr ||
            config.builder ||
            Object.keys(config.environments ?? {}).some((name) => name !== 'client')
          )
          if (!hasServerBuild) {
            return
          }

          const root = config.root ? path.resolve(config.root) : process.cwd()
          if (options?.input) {
            if (options.input.length === 0) {
              return
            }
          } else {
            const defaultEntry = path.resolve(root, defaultOptions.input[0].replace(/^\//, ''))
            if (!existsSync(defaultEntry)) {
              return
            }
          }

          active = true

          if (options?.jsxImportSource) {
            resolvedJsxImportSource = options.jsxImportSource
          } else {
            const tsJsx = readTsConfigJsxImportSource(root)
            if (!tsJsx || tsJsx === 'hono/jsx' || tsJsx === 'hono/jsx/dom') {
              resolvedJsxImportSource = defaultOptions.jsxImportSource
            }
          }

          return {
            builder: config.builder ?? {},
          }
        },
      },
      configEnvironment: {
        order: 'post',
        handler(this: ConfigContext | void, name, envConfig) {
          if (!active || name !== 'client') {
            return
          }

          if (envConfig.build?.ssr) {
            envConfig.build.ssr = false
          }

          cleanInheritedServerBundlerOptions(
            envConfig.build?.rollupOptions as BundlerOptions | undefined
          )
          cleanInheritedServerBundlerOptions(
            (envConfig.build as { rolldownOptions?: BundlerOptions } | undefined)?.rolldownOptions
          )

          const input = options?.input ?? defaultOptions.input
          const assetsDir = options?.assetsDir ?? defaultOptions.assetsDir
          const bundlerOptionsKey = this?.meta?.rolldownVersion
            ? 'rolldownOptions'
            : 'rollupOptions'

          return {
            build: {
              ssr: false,
              assetsDir,
              manifest: envConfig.build?.manifest || true,
              [bundlerOptionsKey]: {
                input,
              },
            },
          }
        },
      },
      buildApp: {
        order: 'pre',
        async handler(builder) {
          if (!active) {
            return
          }
          const clientEnv = builder.environments.client
          if (clientEnv && !clientEnv.isBuilt) {
            await builder.build(clientEnv)
          }
        },
      },
    },
    {
      name: 'honox-vite-client-environment-build',
      sharedDuringBuild: true,
      apply: isSingleBuild,
      buildApp: {
        order: 'post',
        async handler(builder) {
          if (!active) {
            return
          }
          for (const environment of Object.values(builder.environments)) {
            if (!environment.isBuilt) {
              await builder.build(environment)
            }
          }
        },
      },
    },
    {
      name: 'honox-vite-client-jsx',
      sharedDuringBuild: true,
      apply: isSingleBuild,
      enforce: 'pre',
      applyToEnvironment: (environment) => environment.name === 'client',
      transform(code, id) {
        if (!active || !resolvedJsxImportSource) {
          return
        }
        if (/\.[jt]sx(?:$|\?)/.test(id) && !/@jsxImportSource\b/.test(code)) {
          return {
            code: `/** @jsxImportSource ${resolvedJsxImportSource} */\n${code}`,
            map: null,
          }
        }
      },
    },
  ]
}

export default client
