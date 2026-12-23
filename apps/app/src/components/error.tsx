import { type ErrorComponentProps, Link, useRouter } from "@tanstack/react-router";
import { TriangleAlertIcon } from "lucide-react";

import { StatusPage } from "#/components/status-page";
import { Button } from "#/components/ui/button";

export default function ErrorPage({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  return (
    <StatusPage
      description="This page failed to load. Try again, or return to the home page. If you opened a link, it may be incomplete."
      icon={TriangleAlertIcon}
      title="Something Went Wrong"
    >
      {import.meta.env.DEV && (
        <p className="w-full rounded-md bg-muted p-3 text-left font-mono text-sm leading-relaxed wrap-anywhere">
          {error instanceof Error ? error.message : String(error)}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          Try Again
        </Button>
        <Button asChild variant="outline">
          <Link to="/">Home</Link>
        </Button>
      </div>
    </StatusPage>
  );
}
