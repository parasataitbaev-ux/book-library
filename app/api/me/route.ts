import { auth } from "@/auth";
import type { ProgressStatus } from "@/lib/db-types";
import { getServiceSupabase } from "@/lib/supabase-admin";

function buildShelves(rows: { bookId: string; status: ProgressStatus }[]) {
  const shelves = { reading: [] as string[], read: [] as string[], dropped: [] as string[] };
  for (const r of rows) {
    if (r.status === "reading") shelves.reading.push(r.bookId);
    else if (r.status === "completed") shelves.read.push(r.bookId);
    else if (r.status === "dropped") shelves.dropped.push(r.bookId);
  }
  return shelves;
}

export async function GET() {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = getServiceSupabase();
  const { data: user, error: userError } = await supabase.from("User").select("*").eq("id", id).maybeSingle();
  if (userError) throw userError;
  if (!user) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data: progress, error: progressError } = await supabase
    .from("UserProgress")
    .select("bookId, status")
    .eq("userId", id);

  if (progressError) throw progressError;

  return Response.json({
    id: user.id,
    email: user.email,
    name: user.name,
    nickname: user.nickname,
    avatar: user.avatar,
    shelves: buildShelves((progress ?? []) as { bookId: string; status: ProgressStatus }[]),
  });
}
