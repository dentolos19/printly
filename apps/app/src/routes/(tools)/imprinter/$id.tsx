import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Spinner } from "#/components/ui/spinner";
import { TooltipProvider } from "#/components/ui/tooltip";
import { useServer } from "#/lib/providers/server";
import { textSearch } from "#/lib/search";
import { pageHead, publicHead } from "#/lib/seo";
import type { Imprint } from "#/lib/server/imprint";

import { ImprinterContent } from "./-components";
import { ImprinterProvider } from "./-components/hooks/use-imprinter";

export const Route = createFileRoute("/(tools)/imprinter/$id")({
  validateSearch: textSearch("design", "product", "variant"),
  component: Page,
  head: ({ params }: { params: { id: string } }) =>
    params.id === "new"
      ? publicHead(
          "/imprinter/new",
          "Imprinter",
          "Place your artwork on a 3D model of a shirt, hoodie, or mug, and see the print before you order it.",
        )
      : pageHead("Imprinter"),
});

function Page() {
  const { id } = Route.useParams();
  const { design, product, variant } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { api } = useServer();

  // The address gets an ID once a new imprint is saved, which must not load it again
  const [openedId] = useState(id === "new" ? null : id);
  const [imprint, setImprint] = useState<Imprint | null>(null);
  const [isLoading, setIsLoading] = useState(openedId !== null);

  useEffect(() => {
    if (!openedId) return;

    api.imprint
      .getImprint(openedId)
      .then(setImprint)
      .catch((error) => {
        console.error("Failed to load imprint:", error);
        void navigate({ params: { id: "new" }, to: "/imprinter/$id" });
      })
      .finally(() => setIsLoading(false));
  }, [api.imprint, navigate, openedId]);

  if (isLoading) {
    return (
      <div className="flex h-dvh items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
        <Spinner />
        Loading imprint…
      </div>
    );
  }

  return (
    <div className="h-dvh overflow-hidden">
      <h1 className="sr-only">Imprinter</h1>
      <TooltipProvider delayDuration={300}>
        <ImprinterProvider
          initialDesignId={!openedId && !product && design ? design : null}
          initialImprint={imprint}
          initialProductId={product}
          initialVariantId={variant}
        >
          <ImprinterContent />
        </ImprinterProvider>
      </TooltipProvider>
    </div>
  );
}
