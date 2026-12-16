import { auth } from "@/lib/auth";
import { ApiError, runApiRequest } from "@/lib/api/http";
import {
  getUserNotifications,
  markAllNotificationsAsRead,
} from "@/services/notification.service";

async function requireUserId(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user?.id) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication is required.");
  }
  return session.user.id;
}

export async function GET(request: Request) {
  return runApiRequest(async () => {
    const userId = await requireUserId(request);
    return { data: await getUserNotifications(userId) };
  });
}

export async function POST(request: Request) {
  return runApiRequest(async () => {
    const userId = await requireUserId(request);
    await markAllNotificationsAsRead(userId);
    return { data: true };
  });
}
