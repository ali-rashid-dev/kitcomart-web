import { auth } from "@/lib/auth";
import { ApiError } from "@/lib/api/http";
import { getCustomerApiAccessRepository } from "@/repositories/customer.repository";

export type ApiCustomer = {
  userId: string;
};

export async function getOptionalCustomer(headers: Headers): Promise<ApiCustomer | null> {
  const session = await auth.api.getSession({ headers });
  const userId = session?.user?.id;
  if (!userId) return null;

  const access = await getCustomerApiAccessRepository(userId);
  if (!access || access.banned || access.role !== "CUSTOMER") {
    throw new ApiError(403, "FORBIDDEN", "This account cannot access customer resources.");
  }

  return { userId: access.id };
}

export async function requireCustomer(headers: Headers): Promise<ApiCustomer> {
  const customer = await getOptionalCustomer(headers);
  if (!customer) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication is required.");
  }
  return customer;
}