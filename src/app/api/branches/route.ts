import { prisma } from '@/lib/prisma';
import { handleApiError, jsonOk } from '@/lib/api-helpers';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const branches = await prisma.branch.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        code: true,
        address: true,
        phone: true,
        email: true,
      },
    });
    // Ensure consistent requested display order: NILAMBUR, CALICUT, EDAKKARA
    const order = ['NILAMBUR', 'CALICUT', 'EDAKKARA'];
    branches.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
    return jsonOk(branches);
  } catch (err) {
    return handleApiError(err);
  }
}
