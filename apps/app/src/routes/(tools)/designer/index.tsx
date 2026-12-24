import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/(tools)/designer/")({
  beforeLoad: () => {
    throw redirect({ params: { id: "new" }, replace: true, to: "/designer/$id" });
  },
});
