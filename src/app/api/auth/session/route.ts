import { getSessionUser, sanitizeUserForClient } from '@/lib/auth';
import { handleApiError, jsonOk } from '@/lib/api-helpers';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return jsonOk({ user: null });
    return jsonOk({ user: sanitizeUserForClient(user) });
  } catch (err) {
    return handleApiError(err);
  }
}
