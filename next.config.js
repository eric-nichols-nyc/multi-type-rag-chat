/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Externalize packages that don't work with webpack bundling
      config.externals = config.externals || [];
      config.externals.push('undici');
    }
    return config;
  },
}

module.exports = nextConfig
