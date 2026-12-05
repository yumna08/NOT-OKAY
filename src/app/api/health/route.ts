export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return Response.json({ connected: false }, { status: 503 });
  }

  try {
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    return Response.json({ connected: res.ok }, { status: res.ok ? 200 : 503 });
  } catch {
    return Response.json({ connected: false }, { status: 503 });
  }
}