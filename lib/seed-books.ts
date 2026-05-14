import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getServiceSupabase } from "./supabase-admin";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

type SeedBook = {
  id: string;
  title: string;
  author: string;
  genre: string;
  year: number;
  pages: number;
  cover: string;
  description: string;
};

export async function ensureBookSeed() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.warn("[seed-books] Skip: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env");
    return;
  }
  const supabase = getServiceSupabase();
  const { count, error: countError } = await supabase
    .from("Book")
    .select("*", { count: "exact", head: true });

  if (countError) throw countError;
  if (count !== null && count > 0) return;

  const root = path.join(__dirname, "..");
  const raw = readFileSync(path.join(root, "data", "initial-books.json"), "utf8");
  const books = JSON.parse(raw) as SeedBook[];
  const now = new Date().toISOString();
  const rows = books.map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    genre: b.genre,
    year: b.year,
    pages: b.pages,
    cover: b.cover,
    description: b.description ?? "",
    createdAt: now,
    updatedAt: now,
  }));

  const { error } = await supabase.from("Book").insert(rows);
  if (error) throw error;
}
