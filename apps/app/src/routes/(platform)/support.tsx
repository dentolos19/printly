import { createFileRoute, redirect } from "@tanstack/react-router";

import { conversationSearch } from "#/lib/search";

// Support moved to the chat page. Old links and emails still point here.
export const Route = createFileRoute("/(platform)/support")({
  validateSearch: conversationSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/chat", search, replace: true });
  },
});
