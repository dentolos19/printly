import { Image as ImageIcon, Loader2, Sparkles, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { FallbackImage } from "#/components/fallback-image";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Skeleton } from "#/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { Textarea } from "#/components/ui/textarea";
import { useServer } from "#/lib/providers/server";
import { type Asset, getAssetUrl } from "#/lib/server/asset";
import { CopyrightError } from "#/lib/server/request";
import { cn } from "#/lib/utils";
import { ToolPanel } from "#/routes/(tools)/-components/tool-panel";
import { useDesigner } from "#/routes/(tools)/designer/-components/hooks/use-designer";
import { ART_STYLES, type ArtStyle, type ToolType } from "#/routes/(tools)/designer/-types";

const PANEL_TITLES: Partial<Record<ToolType, string>> = {
  "ai-generator": "AI Generator",
  assets: "Assets",
  shapes: "Shapes",
  stickers: "Stickers",
};

export function LeftPanel() {
  const { activeTool, setActiveTool } = useDesigner();
  const title = PANEL_TITLES[activeTool];
  if (!title) return null;

  return (
    <ToolPanel onClose={() => setActiveTool("select")} side="left" title={title}>
      {activeTool === "ai-generator" && <AIGeneratorPanel />}
      {activeTool === "shapes" && <ShapesPanel />}
      {activeTool === "stickers" && <StickersPanel />}
      {activeTool === "assets" && <AssetsPanel />}
    </ToolPanel>
  );
}

function AIGeneratorPanel() {
  const { generatedImages, isGenerating, generateImage, addImage } = useDesigner();
  const [prompt, setPrompt] = useState("");
  const [selectedStyle, setSelectedStyle] = useState<ArtStyle | undefined>(undefined);

  function handleGenerate() {
    if (!prompt.trim() || isGenerating) return;
    generateImage(prompt.trim(), selectedStyle)
      .then((meta) => {
        if (meta.promptRewritten) {
          toast.info(meta.rewriteExplanation || "Your prompt was modified to avoid copyrighted material.");
        }
      })
      .catch((error: unknown) => {
        toast.error(
          error instanceof CopyrightError ? error.message : "The image could not be generated. Try again in a moment.",
        );
      });
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleGenerate();
    }
  }

  const style = ART_STYLES.find(({ value }) => value === selectedStyle);

  return (
    <div className={"flex flex-col gap-4 p-3"}>
      {/* Art Style Selection */}
      <div className={"flex flex-col gap-2"}>
        <Label className={"text-xs font-medium text-muted-foreground"}>Art Style</Label>
        <div className={"grid grid-cols-2 gap-1.5"}>
          {ART_STYLES.map((style) => (
            <Button
              className={cn(
                "h-auto flex-col gap-0.5 py-2 text-xs",
                selectedStyle === style.value && "ring-2 ring-offset-1",
              )}
              disabled={isGenerating}
              key={style.value}
              onClick={() => setSelectedStyle(selectedStyle === style.value ? undefined : style.value)}
              size={"sm"}
              type={"button"}
              variant={selectedStyle === style.value ? "default" : "outline"}
            >
              <span className={"font-medium"}>{style.label}</span>
            </Button>
          ))}
        </div>
        {style && <p className="text-xs text-muted-foreground">{style.description}</p>}
      </div>

      {/* Prompt input */}
      <div className={"flex flex-col gap-2"}>
        <Label className={"text-xs font-medium text-muted-foreground"}>Prompt</Label>
        <Textarea
          aria-label="Prompt"
          className={"min-h-20 resize-none"}
          disabled={isGenerating}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={"A lighthouse on a cliff, two colors"}
          value={prompt}
        />
        <Button
          className={"w-full gap-2"}
          disabled={!prompt.trim() || isGenerating}
          onClick={handleGenerate}
          type={"button"}
        >
          {isGenerating ? <Loader2 className="animate-spin" /> : <Sparkles />}
          Generate {style && `(${style.label})`}
        </Button>
      </div>

      {/* Generated results */}
      <div className={"flex flex-col gap-2"}>
        <Label className={"text-xs font-medium text-muted-foreground"}>Generated Results</Label>

        {isGenerating && (
          <div className={"grid grid-cols-2 gap-2"}>
            <Skeleton className={"aspect-square rounded-lg"} />
            <Skeleton className={"aspect-square rounded-lg"} />
          </div>
        )}

        {generatedImages.length > 0 && (
          <div className={"grid grid-cols-2 gap-2"}>
            {generatedImages.map((image) => (
              <button
                className={cn(
                  "group relative aspect-square overflow-hidden rounded-lg border",
                  "outline-none hover:ring-2 hover:ring-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                )}
                key={image.id}
                onClick={() => addImage(getAssetUrl(image.id))}
                type={"button"}
              >
                <img
                  alt={image.prompt}
                  className={"h-full w-full object-cover transition-transform group-hover:scale-105"}
                  src={getAssetUrl(image.id)}
                />
                <div
                  className={cn(
                    "absolute inset-0 flex items-end bg-linear-to-t from-black/60 to-transparent",
                    "opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100",
                  )}
                >
                  <div className={"p-2"}>
                    {image.style && (
                      <span className={"mb-1 inline-block rounded bg-white/20 px-1.5 py-0.5 text-[10px] text-white"}>
                        {ART_STYLES.find((s) => s.value === image.style)?.label}
                      </span>
                    )}
                    <p className={"line-clamp-2 text-xs text-white"}>{image.prompt}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {!isGenerating && generatedImages.length === 0 && (
          <div className={"flex flex-col items-center justify-center py-8 text-center"}>
            <Sparkles className={"h-10 w-10 text-muted-foreground/50"} />
            <p className={"mt-2 text-sm text-muted-foreground"}>No Images Yet</p>
            <p className={"text-xs text-muted-foreground"}>Describe one above to start.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function ShapesPanel() {
  const { addRectangle, addCircle, addTriangle, addLine, setActiveTool } = useDesigner();

  const shapes = [
    { label: "Rectangle", className: "size-8 rounded-sm bg-blue-500", add: addRectangle },
    { label: "Circle", className: "size-8 rounded-full bg-green-500", add: addCircle },
    {
      label: "Triangle",
      className: "size-8 bg-amber-500 [clip-path:polygon(50%_0,100%_100%,0_100%)]",
      add: addTriangle,
    },
    { label: "Line", className: "h-1 w-8 bg-foreground", add: addLine },
  ];

  return (
    <div className="flex flex-col gap-4 p-3">
      <Label className="text-xs font-medium text-muted-foreground">Basic Shapes</Label>
      <div className="grid grid-cols-2 gap-2">
        {shapes.map(({ add, className, label }) => (
          <Button
            className="aspect-square h-auto flex-col gap-2"
            key={label}
            onClick={() => {
              add();
              setActiveTool("select");
            }}
            type="button"
            variant="outline"
          >
            <div className={className} />
            <span className="text-xs">{label}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}

const STICKERS = [
  { emoji: "⭐", label: "Star" },
  { emoji: "❤️", label: "Heart" },
  { emoji: "🔥", label: "Fire" },
  { emoji: "👍", label: "Thumbs Up" },
  { emoji: "😊", label: "Smile" },
  { emoji: "🎉", label: "Party Popper" },
  { emoji: "🚀", label: "Rocket" },
  { emoji: "✅", label: "Check Mark" },
];

function StickersPanel() {
  const { addText, setActiveTool } = useDesigner();

  function handleStickerClick(emoji: string) {
    addText(emoji);
    setActiveTool("select");
  }

  return (
    <div className={"flex flex-col gap-4 p-3"}>
      <Label className={"text-xs font-medium text-muted-foreground"}>Emoji Stickers</Label>
      <div className={"grid grid-cols-4 gap-2"}>
        {STICKERS.map((sticker) => (
          <Button
            aria-label={`Add ${sticker.label}`}
            className="aspect-square h-auto text-2xl"
            key={sticker.label}
            onClick={() => handleStickerClick(sticker.emoji)}
            type={"button"}
            variant={"outline"}
          >
            {sticker.emoji}
          </Button>
        ))}
      </div>
    </div>
  );
}

function AssetsPanel() {
  const { addImage, setActiveTool } = useDesigner();
  const { api } = useServer();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [isLoadingAssets, setIsLoadingAssets] = useState(true);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    api.asset
      .getAssets()
      .then((assets) => setAssets(assets.filter((asset) => asset.type.startsWith("image/"))))
      .catch((error) => console.error("Failed to load assets:", error))
      .finally(() => setIsLoadingAssets(false));
  }, [api.asset]);

  function placeAsset(id: string) {
    addImage(getAssetUrl(id));
    setActiveTool("select");
  }

  async function uploadImage(getFile: () => File | Promise<File>, failure: string) {
    setIsUploading(true);
    try {
      const { id } = await api.asset.uploadAsset(await getFile());
      placeAsset(id);
    } catch (error) {
      console.error("Failed to upload the image:", error);
      toast.error(error instanceof CopyrightError ? error.message : failure);
    } finally {
      setIsUploading(false);
    }
  }

  function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void uploadImage(() => file, "The image could not be uploaded.");
  }

  function handleUrlSubmit() {
    const url = imageUrl.trim();
    if (!url || isUploading) return;

    void uploadImage(async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`The image answered with ${response.status}.`);
      const blob = await response.blob();
      return new File([blob], url.split("/").pop() || "image.png", { type: blob.type });
    }, "That address could not be read. Save the image, then choose the file instead.");
  }

  return (
    <div className={"flex flex-col gap-4 p-3"}>
      <Tabs className={"w-full"} defaultValue={"library"}>
        <TabsList className={"grid w-full grid-cols-2"}>
          <TabsTrigger value={"library"}>Library</TabsTrigger>
          <TabsTrigger value={"upload"}>Upload</TabsTrigger>
        </TabsList>

        <TabsContent className={"mt-4"} value={"library"}>
          <div className={"flex flex-col gap-2"}>
            <Label className={"text-xs font-medium text-muted-foreground"}>Your Assets</Label>

            {isLoadingAssets && (
              <div className={"grid grid-cols-2 gap-2"}>
                <Skeleton className={"aspect-square rounded-lg"} />
                <Skeleton className={"aspect-square rounded-lg"} />
                <Skeleton className={"aspect-square rounded-lg"} />
                <Skeleton className={"aspect-square rounded-lg"} />
              </div>
            )}

            {!isLoadingAssets && assets.length > 0 && (
              <div className={"grid grid-cols-2 gap-2"}>
                {assets.map((asset) => (
                  <button
                    className={cn(
                      "group relative aspect-square overflow-hidden rounded-lg border bg-muted",
                      "outline-none hover:ring-2 hover:ring-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                    )}
                    key={asset.id}
                    onClick={() => placeAsset(asset.id)}
                    type={"button"}
                  >
                    <FallbackImage
                      alt={asset.name}
                      className={"h-full w-full object-cover transition-transform group-hover:scale-105"}
                      src={getAssetUrl(asset.id)}
                    />
                    <div
                      className={cn(
                        "absolute inset-0 flex items-end bg-linear-to-t from-black/60 to-transparent",
                        "opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100",
                      )}
                    >
                      <p className={"line-clamp-2 p-2 text-xs text-white"}>{asset.name}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {!isLoadingAssets && assets.length === 0 && (
              <div className={"flex flex-col items-center justify-center py-8 text-center"}>
                <ImageIcon className={"h-10 w-10 text-muted-foreground/50"} />
                <p className={"mt-2 text-sm text-muted-foreground"}>No Images Yet</p>
                <p className={"text-xs text-muted-foreground"}>Upload one to use it here.</p>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent className={"mt-4"} value={"upload"}>
          <div className={"flex flex-col gap-4"}>
            {/* Upload from file */}
            <div className={"flex flex-col gap-2"}>
              <Label className={"text-xs font-medium text-muted-foreground"}>Upload Image</Label>
              <input
                accept={"image/*"}
                className={"hidden"}
                disabled={isUploading}
                onChange={handleFileSelect}
                ref={fileInputRef}
                type={"file"}
              />
              <Button
                className={"w-full gap-2"}
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                type={"button"}
                variant={"outline"}
              >
                {isUploading ? <Loader2 className="animate-spin" /> : <Upload />}
                {isUploading ? "Uploading…" : "Choose File"}
              </Button>
            </div>

            {/* Add from URL */}
            <div className={"flex flex-col gap-2"}>
              <Label className={"text-xs font-medium text-muted-foreground"}>From URL</Label>
              <div className={"flex gap-2"}>
                <Input
                  aria-label="Image Address"
                  disabled={isUploading}
                  onChange={(e) => setImageUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleUrlSubmit();
                  }}
                  placeholder={"https://..."}
                  type={"url"}
                  value={imageUrl}
                />
                <Button
                  aria-label="Add Image From URL"
                  disabled={!imageUrl.trim() || isUploading}
                  onClick={handleUrlSubmit}
                  size={"icon"}
                  type={"button"}
                >
                  {isUploading ? <Loader2 className="animate-spin" /> : <Upload />}
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
