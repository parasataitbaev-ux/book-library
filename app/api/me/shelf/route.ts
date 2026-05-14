import { createId } from "@paralleldrive/cuid2";
import { auth } from "@/auth";
import type { ProgressStatus } from "@/lib/db-types";
import { getServiceSupabase } from "@/lib/supabase-admin";

const UI_SHELVES = ["reading", "read", "dropped"] as const;

function uiShelfToStatus(shelf: string): ProgressStatus {
  if (shelf === "reading") return "reading";
  if (shelf === "read") return "completed";
  if (shelf === "dropped") return "dropped";
  throw new Error("invalid_shelf");
}

export async function PATCH(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const bookId = String(body.bookId ?? "").trim();
    const shelf = body.shelf === null || body.shelf === "" ? null : String(body.shelf);

    if (!bookId) {
      return Response.json({ error: "validation_error" }, { status: 400 });
    }

    const supabase = getServiceSupabase();
    const now = new Date().toISOString();

    if (shelf === null) {
      const { error } = await supabase.from("UserProgress").delete().eq("userId", userId).eq("bookId", bookId);
      if (error) throw error;
      return Response.json({ ok: true });
    }

    if (!UI_SHELVES.includes(shelf as (typeof UI_SHELVES)[number])) {
      return Response.json({ error: "validation_error" }, { status: 400 });
    }

    const status = uiShelfToStatus(shelf);

    const { data: existing } = await supabase
      .from("UserProgress")
      .select("id")
      .eq("userId", userId)
      .eq("bookId", bookId)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase
        .from("UserProgress")
        .update({ status, updatedAt: now })
        .eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("UserProgress").insert({
        id: createId(),
        userId,
        bookId,
        status,
        createdAt: now,
        updatedAt: now,
      });
      if (error) throw error;
    }

    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "internal_error" }, { status: 500 });
  }
}
