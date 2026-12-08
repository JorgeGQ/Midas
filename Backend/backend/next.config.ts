import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const localDevOrigins = Object.values(os.networkInterfaces())
  .flatMap((interfaces) => interfaces ?? [])
  .filter((network) => network.family === 'IPv4' && !network.internal)
  .map((network) => network.address)

const nextConfig: NextConfig = {
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }
    return webpackConfig
  },
  turbopack: { root: path.resolve(dirname) },
  devIndicators: false,
  output: 'standalone',
  poweredByHeader: false,
  allowedDevOrigins: localDevOrigins,
  env: {
    // Solo valores públicos: nunca poner secretos aquí.
    NEXT_PUBLIC_SITE_URL: process.env.PUBLIC_URL || 'http://localhost:3000',
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
