export const dynamic = "force-dynamic";

// Orders no longer expire: a pending order keeps its reservation until the customer confirms/cancels
// or the owner cancels it in the admin. This endpoint is kept only so any scheduled caller still gets
// a 200; it changes nothing.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }
  return Response.json({ ok: true, note: "Automatic order expiry is disabled." });
}
