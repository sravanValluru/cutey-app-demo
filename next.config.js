/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  serverExternalPackages: ['socket.io', 'ws'],
}

module.exports = nextConfig
