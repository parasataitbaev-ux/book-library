import bcrypt from "bcryptjs";
import { createId } from "@paralleldrive/cuid2";
import { getServiceSupabase } from "@/lib/supabase-admin";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    const password = String(body.password ?? "");

    if (!name || !email || !password || password.length < 6) {
      return Response.json({ error: "validation_error" }, { status: 400 });
    }

    const supabase = getServiceSupabase();
    const { data: exists } = await supabase.from("User").select("id").eq("email", email).maybeSingle();
    if (exists) {
      return Response.json({ error: "email_taken" }, { status: 409 });
    }

    const hash = await bcrypt.hash(password, 12);
    const now = new Date().toISOString();
    const { error } = await supabase.from("User").insert({
      id: createId(),
      name,
      email,
      password: hash,
      nickname: name,
      avatar: "",
      createdAt: now,
      updatedAt: now,
    });

    if (error?.code === "23505") {
      return Response.json({ error: "email_taken" }, { status: 409 });
    }
    if (error) throw error;

    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "internal_error" }, { status: 500 });
  }
}
