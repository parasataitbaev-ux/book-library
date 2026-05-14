export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureBookSeed } = await import("./lib/seed-books");
    await ensureBookSeed();
  }
}
