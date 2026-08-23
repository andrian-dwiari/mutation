import { NextResponse } from "next/server";

export function handleApiError(err: unknown): NextResponse {
  const message = err instanceof Error ? err.message : "Terjadi kesalahan tak terduga.";

  if (message.startsWith("REDIS_NOT_CONFIGURED")) {
    return NextResponse.json(
      { error: message.replace("REDIS_NOT_CONFIGURED: ", "") },
      { status: 503 }
    );
  }
  if (message.startsWith("NOT_FOUND")) {
    return NextResponse.json(
      { error: message.replace("NOT_FOUND: ", "") },
      { status: 404 }
    );
  }
  return NextResponse.json({ error: message }, { status: 500 });
}
