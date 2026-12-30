/**
 * Next.js instrumentation hook — `register()` runs once when a server
 * instance starts (see node_modules/next/dist/docs/app/api-reference/
 * file-conventions/instrumentation.md).
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV !== "production") return;
  const { startMemorySampler } = await import("@/lib/memorySampler");
  startMemorySampler();
}
