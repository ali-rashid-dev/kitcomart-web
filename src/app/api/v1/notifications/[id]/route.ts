import { auth } from "@/lib/auth";
import { ApiError, runApiRequest } from "@/lib/api/http";
import {
  dismissNotification,
  markNotificationAsRead,
} from "@/services/notification.service";

async function requireUserId(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user?.id) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication is required.");
  }
  return session.user.id;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return runApiRequest(async () => {
    const userId = await requireUserId(request);
    const { id } = await params;
    return { data: await markNotificationAsRead(id, userId) };
  });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return runApiRequest(async () => {
    const userId = await requireUserId(request);
    const { id } = await params;
    return { data: await dismissNotification(id, userId) };
  });
}
