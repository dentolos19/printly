import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

export const Route = createFileRoute("/(tools)/imprinter/")({
  component: Page,
});

function Page() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate({ to: "/imprinter/$id", params: { id: "new" }, replace: true });
  }, [navigate]);

  return (
    <div className="flex h-dvh w-dvw items-center justify-center">
      <div className="flex flex-col items-center gap-2">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <span className="text-sm text-muted-foreground">Loading imprinter...</span>
      </div>
    </div>
  );
}
