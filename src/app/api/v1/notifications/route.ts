import { requireCustomer } from "@/lib/api/auth";
import { runApiRequest } from "@/lib/api/http";
import {
  getUserNotifications,
  markAllNotificationsAsRead,
} from "@/services/notification.service";

async function requireUserId(request: Request) {
  return (await requireCustomer(request.headers)).userId;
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
