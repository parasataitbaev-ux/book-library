import { createId } from "@paralleldrive/cuid2";
import { getServiceSupabase } from "@/lib/supabase-admin";

export async function GET() {
  try {
    const supabase = getServiceSupabase();
    const { data: books, error } = await supabase.from("Book").select("*").order("title", { ascending: true });
    if (error) throw error;
    return Response.json(books ?? []);
  } catch (e) {
    console.error(e);
    return Response.json({ error: "internal_error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const title = String(body.title ?? "").trim();
    const author = String(body.author ?? "").trim();
    const genre = String(body.genre ?? "").trim();
    const year = Number(body.year);
    const pages = Number(body.pages);
    const description = String(body.description ?? "").trim();
    const coverInput = typeof body.cover === "string" ? body.cover.trim() : "";

    if (!title || !author || !genre || !Number.isFinite(year) || !Number.isFinite(pages) || pages < 1) {
      return Response.json({ error: "validation_error" }, { status: 400 });
    }

    const cover =
      coverInput ||
      `https://covers.openlibrary.org/b/title/${encodeURIComponent(title)}-L.jpg`;

    const now = new Date().toISOString();
    const supabase = getServiceSupabase();
    const { data: book, error } = await supabase
      .from("Book")
      .insert({
        id: createId(),
        title,
        author,
        genre,
        year: Math.trunc(year),
        pages: Math.trunc(pages),
        cover,
        description,
        createdAt: now,
        updatedAt: now,
      })
      .select()
      .single();

    if (error) throw error;
    return Response.json(book, { status: 201 });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "internal_error" }, { status: 500 });
  }
}
