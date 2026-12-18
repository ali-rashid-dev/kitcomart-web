import { requireCustomer } from "@/lib/api/auth";
import { ApiError, runApiRequest } from "@/lib/api/http";
import { getProfileForUser, updateProfileForUser } from "@/services/profile.service";
import { updateProfileSchema } from "@/validations/profile";

async function requireUserId(request: Request) {
  return (await requireCustomer(request.headers)).userId;
}

export function GET(request: Request) {
  return runApiRequest(async () => {
    const userId = await requireUserId(request);
    return { data: await getProfileForUser(userId) };
  });
}

export function PATCH(request: Request) {
  return runApiRequest(async () => {
    const userId = await requireUserId(request);

    let input: unknown;
    try {
      input = await request.json();
    } catch {
      throw new ApiError(400, "VALIDATION_ERROR", "Request body must be valid JSON.");
    }

    const parsed = updateProfileSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Please check your submitted information.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      );
    }

    return { data: await updateProfileForUser(userId, parsed.data) };
  });
}
