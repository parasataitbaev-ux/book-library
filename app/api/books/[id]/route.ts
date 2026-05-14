import { getServiceSupabase } from "@/lib/supabase-admin";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const supabase = getServiceSupabase();
    const { data: book, error } = await supabase.from("Book").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!book) {
      return Response.json({ error: "not_found" }, { status: 404 });
    }
    return Response.json(book);
  } catch (e) {
    console.error(e);
    return Response.json({ error: "internal_error" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const supabase = getServiceSupabase();
    const { data, error } = await supabase.from("Book").delete().eq("id", id).select("id");
    if (error) throw error;
    if (!data?.length) {
      return Response.json({ error: "not_found" }, { status: 404 });
    }
    return new Response(null, { status: 204 });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "internal_error" }, { status: 500 });
  }
}
