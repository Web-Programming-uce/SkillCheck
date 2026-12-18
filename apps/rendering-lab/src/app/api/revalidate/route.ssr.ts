import { timingSafeEqual } from "node:crypto";

import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

/**
 * On-demand ISR trigger — server builds only.
 *
 * The file is `route.ssr.ts`, so `pageExtensions` in `next.config.ts` hides it
 * from the static export, where a POST handler cannot exist. The secret is read
 * from `REVALIDATE_SECRET` and never hard-coded: without it the endpoint
 * answers 503 instead of silently disabling the check.
 *
 *   POST /api/revalidate
 *   x-revalidate-secret: <REVALIDATE_SECRET>
 *   { "id": "<tip id>" }   → revalidate that page
 *   {}                     → revalidate every /isr/[id] page
 */
export const dynamic = "force-dynamic";

type Body = { id?: unknown };

export async function POST(request: Request) {
  const expected = process.env.REVALIDATE_SECRET;

  if (!expected) {
    return NextResponse.json(
      {
        error:
          "REVALIDATE_SECRET is not configured. Start the server with REVALIDATE_SECRET=... to enable this endpoint.",
      },
      { status: 503 },
    );
  }

  const provided = request.headers.get("x-revalidate-secret") ?? "";
  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(provided);

  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return NextResponse.json({ error: "Invalid secret." }, { status: 401 });
  }

  let body: Body = {};
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed === "object" && parsed !== null) {
      body = parsed as Body;
    }
  } catch {
    body = {};
  }

  const id = typeof body.id === "string" && body.id.length > 0 ? body.id : null;

  if (id) {
    revalidatePath(`/isr/${id}`);
  } else {
    revalidatePath("/isr/[id]", "page");
  }

  return NextResponse.json({
    revalidated: true,
    target: id ? `/isr/${id}` : "/isr/[id]",
    at: new Date().toISOString(),
  });
}
