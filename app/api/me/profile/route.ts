import { auth } from "@/auth";
import { getServiceSupabase } from "@/lib/supabase-admin";

export async function PATCH(req: Request) {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const patch: { nickname?: string; avatar?: string } = {};
    if (typeof body.nickname === "string") {
      patch.nickname = body.nickname.trim();
    }
    if (typeof body.avatar === "string") {
      patch.avatar = body.avatar;
    }
    if (Object.keys(patch).length === 0) {
      return Response.json({ error: "validation_error" }, { status: 400 });
    }

    const data = { ...patch, updatedAt: new Date().toISOString() };

    const supabase = getServiceSupabase();
    const { error } = await supabase.from("User").update(data).eq("id", id);
    if (error) throw error;

    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "internal_error" }, { status: 500 });
  }
}
