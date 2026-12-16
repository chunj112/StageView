import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

const sqlStatus: Record<string, number> = {
  SALES_CLOSED: 409,
  SEAT_CONFLICT: 409,
  IDEMPOTENCY_MISMATCH: 409,
  NOT_FOUND: 404,
  ORDER_STATE: 409,
  INVALID_SEAT_TRANSITION: 409,
  BOOKING_BUSY: 503,
  INVALID_DURATION: 400,
  INVALID_SEATS: 400,
  INVALID_RESULT: 400,
  INVALID_SEAT_CHANGE: 400,
  WRONG_EVENT: 409,
  TICKET_VOID: 409,
  ALREADY_CHECKED_IN: 409,
};

export const handleError: ErrorRequestHandler = (
  error,
  _request,
  response,
  _next,
) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({ error: { code: error.code } });
    return;
  }
  if (error instanceof ZodError || error?.type === "entity.parse.failed") {
    response.status(400).json({ error: { code: "INVALID_INPUT" } });
    return;
  }
  if (error?.type === "entity.too.large") {
    response.status(413).json({ error: { code: "PAYLOAD_TOO_LARGE" } });
    return;
  }
  const sqlCode = Object.keys(sqlStatus).find((code) =>
    new RegExp("\\b" + code + "\\b").test(String(error?.message)),
  );
  if (sqlCode) {
    response.status(sqlStatus[sqlCode]).json({ error: { code: sqlCode } });
    return;
  }
  if (
    error?.number === 1205 ||
    /deadlock victim/i.test(String(error?.message))
  ) {
    response.status(503).json({ error: { code: "BOOKING_BUSY" } });
    return;
  }
  // Deliberately omit driver messages, connection parameters and request contents.
  console.error("StageView request failed", {
    kind: error?.name,
    number: error?.number,
  });
  response.status(500).json({ error: { code: "INTERNAL_ERROR" } });
};
