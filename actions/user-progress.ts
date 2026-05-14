"use server";

import { upsertUserBookProgress as upsertUserBookProgressInDb } from "@/lib/user-progress";

export type UserBookProgressStatus = "planned" | "reading" | "completed" | "dropped";

/**
 * Server Action: для пары пользователь + книга создаёт запись в UserProgress или обновляет поле status.
 * Вызов из клиентского компонента Next.js: `import { upsertUserBookProgress } from "@/actions/user-progress"` (настройте alias `@` в tsconfig при необходимости).
 */
export async function upsertUserBookProgress(
  userId: string,
  bookId: string,
  status: UserBookProgressStatus,
) {
  return upsertUserBookProgressInDb(userId, bookId, status);
}
