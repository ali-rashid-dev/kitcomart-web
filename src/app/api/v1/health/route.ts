import { runApiRequest } from "@/lib/api/http";

export function GET() {
  return runApiRequest(async () => ({
    data: { status: "ok", apiVersion: "v1" },
  }));
}