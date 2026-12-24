import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/(tools)/imprinter/")({
  beforeLoad: () => {
    throw redirect({ params: { id: "new" }, replace: true, to: "/imprinter/$id" });
  },
});
