/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  experimental: {
    serverComponentsExternalPackages: ['bcryptjs', 'exceljs', 'jspdf', 'jspdf-autotable', '@prisma/client', 'prisma'],
  },
};

export default nextConfig;
