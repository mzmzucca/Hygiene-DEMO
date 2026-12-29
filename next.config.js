/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: [
    'pdfkit',
    'fontkit',
    'unicode-properties',
  ],

  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
};

module.exports = nextConfig;
