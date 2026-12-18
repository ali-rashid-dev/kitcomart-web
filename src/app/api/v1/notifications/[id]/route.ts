import { requireCustomer } from "@/lib/api/auth";
import { runApiRequest } from "@/lib/api/http";
import {
  dismissNotification,
  markNotificationAsRead,
} from "@/services/notification.service";

async function requireUserId(request: Request) {
  return (await requireCustomer(request.headers)).userId;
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
