import { createFileRoute, redirect } from "@tanstack/react-router";

import { conversationSearch } from "#/lib/search";

// Support moved to the chat page. Old links still point here.
export const Route = createFileRoute("/admin/support")({
  validateSearch: conversationSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/admin/chat", search, replace: true });
  },
});
