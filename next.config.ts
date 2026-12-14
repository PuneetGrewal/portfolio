import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // /live and the projects list are one page now. Keep old links working.
  async redirects() {
    return [
      { source: '/live', destination: '/projects#live', permanent: false },
      { source: '/home', destination: '/', permanent: false },
    ]
  },
}

export default nextConfig
