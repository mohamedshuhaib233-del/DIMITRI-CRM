import { destroySession, getSessionUser } from '@/lib/auth';
import { handleApiError, jsonOk } from '@/lib/api-helpers';
import { logAudit } from '@/lib/audit';

export async function POST() {
  try {
    const user = await getSessionUser();
    await destroySession();
    if (user) {
      await logAudit({
        actorId: user.id,
        branchId: user.branchId,
        action: 'LOGOUT',
        entityType: 'User',
        entityId: user.id,
      });
    }
    return jsonOk({ loggedOut: true });
  } catch (err) {
    return handleApiError(err);
  }
}
