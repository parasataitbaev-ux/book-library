import { createId } from "@paralleldrive/cuid2";
import type { ProgressStatus, UserProgressRow } from "./db-types";
import { getServiceSupabase } from "./supabase-admin";

const ALLOWED: readonly ProgressStatus[] = ["planned", "reading", "completed", "dropped"];

function parseStatus(status: string): ProgressStatus {
  if (ALLOWED.includes(status as ProgressStatus)) {
    return status as ProgressStatus;
  }
  throw new Error(
    `Недопустимый status: ожидается planned | reading | completed | dropped, получено «${status}»`,
  );
}

/**
 * Создаёт или обновляет строку UserProgress для пары (userId, bookId).
 */
export async function upsertUserBookProgress(
  userId: string,
  bookId: string,
  status: ProgressStatus | "planned" | "reading" | "completed" | "dropped",
): Promise<UserProgressRow> {
  const s = parseStatus(status as string);
  const supabase = getServiceSupabase();
  const now = new Date().toISOString();

  const { data: existing } = await supabase
    .from("UserProgress")
    .select("id")
    .eq("userId", userId)
    .eq("bookId", bookId)
    .maybeSingle();

  if (existing) {
    const { data, error } = await supabase
      .from("UserProgress")
      .update({ status: s, updatedAt: now })
      .eq("id", existing.id)
      .select()
      .single();
    if (error) throw error;
    return data as UserProgressRow;
  }

  const { data, error } = await supabase
    .from("UserProgress")
    .insert({
      id: createId(),
      userId,
      bookId,
      status: s,
      createdAt: now,
      updatedAt: now,
    })
    .select()
    .single();

  if (error) throw error;
  return data as UserProgressRow;
}
