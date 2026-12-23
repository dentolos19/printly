/** Reads the conversation to open from a chat link, such as `/chat?conversation=<id>`. */
export function conversationSearch(search: Record<string, unknown>): { conversation?: string } {
  return typeof search["conversation"] === "string" ? { conversation: search["conversation"] } : {};
}

/** Reads the post to open from a community link, such as `/community?post=<id>`. */
export function postSearch(search: Record<string, unknown>): { post?: string } {
  return typeof search["post"] === "string" ? { post: search["post"] } : {};
}
