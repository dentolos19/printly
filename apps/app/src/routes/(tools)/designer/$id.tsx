import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Spinner } from "#/components/ui/spinner";
import { TooltipProvider } from "#/components/ui/tooltip";
import { useIsMobile } from "#/hooks/use-mobile";
import { useServer } from "#/lib/providers/server";
import { pageHead, publicHead } from "#/lib/seo";
import type { Design } from "#/lib/server/design";

import { DesignerCanvas } from "./-components/canvas";
import { DesignerProvider } from "./-components/hooks/use-designer";
import { useDesignerShortcuts } from "./-components/hooks/use-designer-shortcuts";
import { IconToolbar } from "./-components/icon-toolbar";
import { LeftPanel } from "./-components/panels/left-panel";
import { RightPanel } from "./-components/panels/right-panel";
import { StatusBar } from "./-components/status-bar";
import { ToolbarHeader } from "./-components/toolbar-header";

export const Route = createFileRoute("/(tools)/designer/$id")({
  component: Page,
  head: ({ params }) =>
    params.id === "new"
      ? publicHead(
          "/designer/new",
          "Designer",
          "Draw your own artwork with shapes, text, and images, ready to print on a product.",
        )
      : pageHead("Designer"),
});

function Page() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  const { api } = useServer();

  // The address gets an ID once a new design is saved, which must not load it again
  const [openedId] = useState(id === "new" ? null : id);
  const [design, setDesign] = useState<Design | null>(null);
  const [isLoading, setIsLoading] = useState(openedId !== null);

  useEffect(() => {
    if (!openedId) return;

    api.design
      .getDesign(openedId)
      .then(setDesign)
      .catch((error) => {
        console.error("Failed to load design:", error);
        void navigate({ params: { id: "new" }, to: "/designer/$id" });
      })
      .finally(() => setIsLoading(false));
  }, [api.design, navigate, openedId]);

  if (isLoading) {
    return (
      <div className="flex h-dvh items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
        <Spinner />
        Loading design…
      </div>
    );
  }

  return (
    <div className="h-dvh overflow-hidden">
      <h1 className="sr-only">Designer</h1>
      <TooltipProvider delayDuration={300}>
        <DesignerProvider initialDesign={design}>
          <DesignerContent />
        </DesignerProvider>
      </TooltipProvider>
    </div>
  );
}

function DesignerContent() {
  useDesignerShortcuts();
  const isMobile = useIsMobile();
  const [propertiesOpen, setPropertiesOpen] = useState(true);

  // On a phone the panels cover the canvas, so the design is what shows first
  useEffect(() => setPropertiesOpen(!isMobile), [isMobile]);

  return (
    <div className="flex size-full flex-col bg-background">
      <ToolbarHeader />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col-reverse md:flex-row">
        <IconToolbar onPropertiesOpenChange={setPropertiesOpen} propertiesOpen={propertiesOpen} />
        <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
          <LeftPanel />
          <DesignerCanvas />
          {propertiesOpen && <RightPanel onClose={() => setPropertiesOpen(false)} />}
        </div>
      </div>
      <StatusBar />
    </div>
  );
}
