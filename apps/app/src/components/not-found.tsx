import { Link } from "@tanstack/react-router";
import { SearchXIcon } from "lucide-react";

import { Button } from "#/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "#/components/ui/card";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-orange-200">
            <SearchXIcon className="size-8 text-orange-600" />
          </div>
          <h1 className="text-2xl font-bold">Page Not Found</h1>
          <CardDescription>
            The page you are looking for does not exist. It may have been moved or deleted.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild className="h-10 w-full">
            <Link to="/">Home</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
