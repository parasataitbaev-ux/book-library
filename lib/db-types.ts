export type ProgressStatus = "planned" | "reading" | "completed" | "dropped";

export type UserProgressRow = {
  id: string;
  userId: string;
  bookId: string;
  status: ProgressStatus;
  createdAt: string;
  updatedAt: string;
};
