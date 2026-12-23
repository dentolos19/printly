import { createFileRoute, redirect } from "@tanstack/react-router";

import { conversationSearch } from "#/lib/search";

// Messages moved to the chat page. Old links still point here.
export const Route = createFileRoute("/(platform)/messages")({
  validateSearch: conversationSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/chat", search, replace: true });
  },
});
