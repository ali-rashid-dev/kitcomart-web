import { ZodError } from "zod";

export type ApiErrorDetail = {
  path: string;
  message: string;
};

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: ApiErrorDetail[]
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type ApiRequestContext = {
  requestId: string;
};

type ApiHandlerResult<T> = {
  data: T;
  meta?: Record<string, unknown>;
  status?: number;
};

export async function runApiRequest<T>(
  handler: (context: ApiRequestContext) => Promise<ApiHandlerResult<T>>
): Promise<Response> {
  const requestId = crypto.randomUUID();
  const headers = {
    "Cache-Control": "no-store",
    "X-Request-Id": requestId,
  };

  try {
    const result = await handler({ requestId });
    return Response.json(
      {
        success: true,
        data: result.data,
        ...(result.meta ? { meta: result.meta } : {}),
        requestId,
      },
      { status: result.status ?? 200, headers }
    );
  } catch (error) {
    if (error instanceof ApiError) {
      return Response.json(
        {
          success: false,
          error: {
            code: error.code,
            message: error.message,
            ...(error.details ? { details: error.details } : {}),
          },
          requestId,
        },
        { status: error.status, headers }
      );
    }

    if (error instanceof ZodError) {
      return Response.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Please check your submitted information.",
            details: error.issues.map((issue) => ({
              path: issue.path.join("."),
              message: issue.message,
            })),
          },
          requestId,
        },
        { status: 400, headers }
      );
    }

    const errorName = error instanceof Error ? error.name : "UnknownError";
    console.error("[api/v1] Request failed.", { requestId, errorName });
    return Response.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred.",
        },
        requestId,
      },
      { status: 500, headers }
    );
  }
}