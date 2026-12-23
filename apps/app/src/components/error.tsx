import { type ErrorComponentProps, Link, useRouter } from "@tanstack/react-router";
import { AlertTriangleIcon } from "lucide-react";

import { Button } from "#/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "#/components/ui/card";

export default function ErrorPage({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-red-200">
            <AlertTriangleIcon className="size-8 text-red-600" />
          </div>
          <h1 className="text-2xl font-bold">Something Went Wrong</h1>
          <CardDescription>
            This page failed to load. Try again, or return to the home page. If you opened a link, it may be incomplete.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {import.meta.env.DEV && (
            <p className="rounded-md bg-muted p-3 font-mono text-sm leading-relaxed wrap-anywhere">
              {error instanceof Error ? error.message : String(error)}
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              className="h-10 flex-1"
              onClick={() => {
                void router.invalidate();
                reset();
              }}
            >
              Try Again
            </Button>
            <Button asChild className="h-10 flex-1" variant="outline">
              <Link to="/">Home</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
