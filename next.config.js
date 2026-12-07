/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  async redirects() {
    return [
      // Recipe pages live at /recipe/<id>; old or mistyped links to /recipes/<id> returned 404.
      {
        source: '/recipes/:id(rec-[a-z0-9-]+)',
        destination: '/recipe/:id',
        permanent: true,
      },
    ]
  },
}

module.exports = nextConfig
