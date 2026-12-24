export { cn } from "cn";

/**
 * Shared timestamp formatter for chat messages.
 * Produces a consistent "HH:MM" string across all chat components.
 */
export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

export function formatMessageTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
