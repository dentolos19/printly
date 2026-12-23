import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";

import { Spinner } from "#/components/ui/spinner";
import { TooltipProvider } from "#/components/ui/tooltip";
import { useIsMobile } from "#/hooks/use-mobile";
import { useServer } from "#/lib/providers/server";
import { DesignerCanvas } from "#/routes/(tools)/designer/-components/canvas";
import { DesignerProvider, useKeyboardShortcuts } from "#/routes/(tools)/designer/-components/hooks";
import { IconToolbar } from "#/routes/(tools)/designer/-components/icon-toolbar";
import { LeftPanel, RightPanel } from "#/routes/(tools)/designer/-components/panels";
import { StatusBar } from "#/routes/(tools)/designer/-components/status-bar";
import { ToolbarHeader } from "#/routes/(tools)/designer/-components/toolbar-header";
import type { ArtStyle, GeneratedImage } from "#/routes/(tools)/designer/-types";

function DesignerContent() {
  useKeyboardShortcuts();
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

export const Route = createFileRoute("/(tools)/designer/$id")({
  component: Page,
});

function Page() {
  const navigate = useNavigate();
  const params = useParams({ strict: false }) as { id?: string };
  const { api } = useServer();

  const designId = params.id as string | undefined;
  const isNew = designId === "new";

  const [initialDesignId, setInitialDesignId] = useState<string | null>(isNew ? null : designId || null);
  const [initialDesignName, setInitialDesignName] = useState("Untitled Design");
  const [initialGeneratedImages, setInitialGeneratedImages] = useState<GeneratedImage[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load design data and generated images
  useEffect(() => {
    const loadData = () => {
      const promises: Promise<void>[] = [];

      // Load design if editing an existing one
      if (!isNew && designId && designId !== "new") {
        promises.push(
          api.design
            .getDesign(designId)
            .then((design) => {
              setInitialDesignName(design.name);
            })
            .catch((error) => {
              console.error("Failed to load design:", error);
              navigate({ to: "/designer/$id", params: { id: "new" } });
            }),
        );
      }

      // Load previously generated images
      promises.push(
        api.generate
          .getGeneratedImages()
          .then((images) => {
            // Use new public view route for images
            const formattedImages = images.map((img) => ({
              id: img.id,
              url: `/assets/${img.id}/view`,
              prompt: img.prompt,
              style: img.style as ArtStyle | undefined,
              createdAt: new Date(img.createdAt),
            }));
            setInitialGeneratedImages(formattedImages as GeneratedImage[]);
          })
          .catch((error) => {
            console.error("Failed to load generated images:", error);
          }),
      );

      Promise.all(promises).finally(() => {
        setIsLoading(false);
      });
    };

    loadData();
  }, [designId, isNew, api.design, api.generate, navigate]);

  // Save handler
  const handleSave = useCallback(
    (data: { name: string; data: string; cover?: string; currentId: string | null }) => {
      const savedId = data.currentId ?? initialDesignId;

      return new Promise<{ id: string }>((resolve, reject) => {
        if (savedId) {
          // Update existing design
          api.design
            .updateDesign(savedId, {
              name: data.name,
              data: data.data,
              cover: data.cover,
            })
            .then((design) => {
              resolve({ id: design.id });
            })
            .catch(reject);
        } else {
          // Create new design
          api.design
            .createDesign({
              name: data.name,
              data: data.data,
              cover: data.cover,
            })
            .then((design) => {
              setInitialDesignId(design.id);
              // Update URL to include design ID without full reload
              window.history.replaceState(null, "", `/designer/${design.id}`);
              resolve({ id: design.id });
            })
            .catch(reject);
        }
      });
    },
    [initialDesignId, api.design],
  );

  // Load handler (for when design is loaded from backend)
  const handleLoad = useCallback(
    (id: string) => {
      return new Promise<{ name: string; data: string }>((resolve, reject) => {
        api.design
          .getDesign(id)
          .then((design) => {
            resolve({
              name: design.name,
              data: design.data,
            });
          })
          .catch(reject);
      });
    },
    [api.design],
  );

  // Generate image handler for AI Generator
  const handleGenerateImage = useCallback(
    (prompt: string, style?: string) => {
      return new Promise<{
        url: string;
        assetId: string;
        promptRewritten?: boolean;
        rewrittenPrompt?: string;
        rewriteExplanation?: string;
      }>((resolve, reject) => {
        api.generate
          .generateImage(prompt, style)
          .then(({ assetId, promptRewritten, rewrittenPrompt, rewriteExplanation }) => {
            const url = `/assets/${assetId}/view`;
            resolve({ url, assetId, promptRewritten, rewrittenPrompt, rewriteExplanation });
          })
          .catch(reject);
      });
    },
    [api.generate],
  );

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
        <DesignerProvider
          initialDesignId={initialDesignId}
          initialDesignName={initialDesignName}
          initialGeneratedImages={initialGeneratedImages}
          onGenerateImage={handleGenerateImage}
          onLoad={handleLoad}
          onSave={handleSave}
        >
          <DesignerContent />
        </DesignerProvider>
      </TooltipProvider>
    </div>
  );
}
