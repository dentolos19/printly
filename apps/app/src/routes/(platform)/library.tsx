import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Box,
  Copy,
  Download,
  Edit3,
  FileImage,
  ImageIcon,
  type LucideIcon,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "#/components/confirm-dialog";
import { FallbackImage } from "#/components/fallback-image";
import { Page, PageHeader } from "#/components/page";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator } from "#/components/ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "#/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Skeleton } from "#/components/ui/skeleton";
import { Spinner } from "#/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { Textarea } from "#/components/ui/textarea";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import type { Asset } from "#/lib/server/asset";
import type { Design } from "#/lib/server/design";
import type { Imprint } from "#/lib/server/imprint";
import { CopyrightError } from "#/lib/server/request";
import { LibraryCard, libraryCardAction } from "#/routes/(platform)/-components/library-card";

type DesignWithPreview = Design & {
  preview?: string;
};

function LibraryPage() {
  const { api } = useServer();

  const [activeTab, setActiveTab] = useState("designs");
  const [searchQuery, setSearchQuery] = useState("");

  // Designs
  const [designs, setDesigns] = useState<DesignWithPreview[]>([]);
  const [designsLoading, setDesignsLoading] = useState(true);

  // Imprints
  const [imprints, setImprints] = useState<Imprint[]>([]);
  const [imprintsLoading, setImprintsLoading] = useState(true);

  // Assets
  const [assets, setAssets] = useState<Asset[]>([]);
  const [assetsLoading, setAssetsLoading] = useState(true);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});

  // Dialogs
  const [selectedDesign, setSelectedDesign] = useState<DesignWithPreview | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [assetDetailOpen, setAssetDetailOpen] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);

  // Form states
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadDescription, setUploadDescription] = useState("");
  const [uploading, setUploading] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<
    { kind: "imprint"; item: Imprint } | { kind: "asset"; item: Asset } | null
  >(null);

  // Load designs
  const loadDesigns = useCallback(
    async (signal: AbortSignal, previewUrls: string[]) => {
      try {
        setDesignsLoading(true);
        const data = await api.design.getDesigns();

        const designsWithPreviews = await Promise.all(
          data.map(async (design) => {
            let preview: string | undefined;

            if (design.coverId) {
              try {
                const blob = await api.design.getDesignCover(design.id);
                if (!signal.aborted) {
                  preview = URL.createObjectURL(blob);
                  previewUrls.push(preview);
                }
              } catch (error) {
                if (!signal.aborted) console.error("Failed to load cover:", error);
              }
            }

            return { ...design, preview };
          }),
        );

        if (!signal.aborted) setDesigns(designsWithPreviews);
      } catch (error) {
        if (!signal.aborted) {
          toast.error("Failed to load designs");
          console.error(error);
        }
      } finally {
        if (!signal.aborted) setDesignsLoading(false);
      }
    },
    [api.design],
  );

  // Load imprints
  const loadImprints = useCallback(async () => {
    try {
      setImprintsLoading(true);
      const data = await api.imprint.getImprints();
      setImprints(data);
    } catch (error) {
      toast.error("Failed to load imprints");
      console.error(error);
    } finally {
      setImprintsLoading(false);
    }
  }, [api.imprint]);

  // Load assets
  const loadAssets = useCallback(async () => {
    try {
      setAssetsLoading(true);
      const data = await api.asset.getAssets();
      setAssets(data);

      const urls: Record<string, string> = {};
      data.forEach((asset) => {
        urls[asset.id] = `/assets/${asset.id}/view`;
      });
      setImageUrls(urls);
    } catch (error) {
      toast.error("Failed to load assets");
      console.error(error);
    } finally {
      setAssetsLoading(false);
    }
  }, [api.asset]);

  useEffect(() => {
    const controller = new AbortController();
    const previewUrls: string[] = [];
    loadDesigns(controller.signal, previewUrls);
    loadImprints();
    loadAssets();

    // Cleanup object URLs on unmount to prevent memory leaks
    return () => {
      controller.abort();
      previewUrls.forEach(URL.revokeObjectURL);
    };
  }, [loadDesigns, loadImprints, loadAssets]);

  // Filter items by search query
  const filteredDesigns = designs.filter((design) => design.name.toLowerCase().includes(searchQuery.toLowerCase()));

  const filteredImprints = imprints.filter((imprint) => imprint.name.toLowerCase().includes(searchQuery.toLowerCase()));

  const filteredAssets = assets.filter((asset) => asset.name.toLowerCase().includes(searchQuery.toLowerCase()));

  // Design handlers
  const handleOpenRenameDesign = (design: DesignWithPreview) => {
    setSelectedDesign(design);
    setNewName(design.name);
    setNewDescription(design.description || "");
    setRenameDialogOpen(true);
  };

  const handleRenameDesign = async () => {
    if (!selectedDesign || !newName.trim()) return;

    try {
      const updated = await api.design.updateDesign(selectedDesign.id, {
        name: newName.trim(),
        description: newDescription.trim() || undefined,
      });

      setDesigns((prev) =>
        prev.map((d) => (d.id === updated.id ? { ...d, name: updated.name, description: updated.description } : d)),
      );

      toast.success("Design renamed successfully");
      setRenameDialogOpen(false);
      setSelectedDesign(null);
    } catch (error) {
      toast.error("Failed to rename design");
      console.error(error);
    }
  };

  const handleDuplicateDesign = async (design: DesignWithPreview) => {
    try {
      const newDesign = await api.design.createDesign({
        name: `${design.name} (Copy)`,
        description: design.description,
        data: design.data,
      });

      setDesigns((prev) => [{ ...newDesign, preview: design.preview }, ...prev]);
      toast.success("Design duplicated successfully");
    } catch (error) {
      toast.error("Failed to duplicate design");
      console.error(error);
    }
  };

  const handleOpenDeleteDesign = (design: DesignWithPreview) => {
    setSelectedDesign(design);
    setDeleteDialogOpen(true);
  };

  const handleDeleteDesign = async () => {
    if (!selectedDesign) return;

    try {
      await api.design.deleteDesign(selectedDesign.id);
      setDesigns((prev) => prev.filter((d) => d.id !== selectedDesign.id));
      toast.success("Design deleted successfully");
      setDeleteDialogOpen(false);
      setSelectedDesign(null);
    } catch (error) {
      toast.error("Failed to delete design");
      console.error(error);
    }
  };

  // Imprint handlers
  const handleDeleteImprint = async (imprint: Imprint) => {
    try {
      await api.imprint.deleteImprint(imprint.id);
      setImprints((prev) => prev.filter((i) => i.id !== imprint.id));
      toast.success("Imprint deleted successfully");
    } catch (error) {
      toast.error("Failed to delete imprint");
      console.error(error);
    }
  };

  // Asset handlers
  const handleUploadAsset = async () => {
    if (!uploadFile) {
      toast.error("Please select a file");
      return;
    }

    try {
      setUploading(true);
      const asset = await api.asset.uploadAsset(uploadFile, uploadDescription);
      setAssets((prev) => [asset, ...prev]);
      setImageUrls((prev) => ({ ...prev, [asset.id]: `/assets/${asset.id}/view` }));
      toast.success("Asset uploaded successfully");
      setUploadDialogOpen(false);
      setUploadFile(null);
      setUploadDescription("");
    } catch (error) {
      toast.error(error instanceof CopyrightError ? error.message : "Failed to upload asset");
      console.error(error);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteAsset = async (asset: Asset) => {
    try {
      await api.asset.deleteAsset(asset.id);
      setAssets((prev) => prev.filter((a) => a.id !== asset.id));
      toast.success("Asset deleted successfully");
      setAssetDetailOpen(false);
    } catch (error) {
      toast.error("Failed to delete asset");
      console.error(error);
    }
  };

  const openAssetDetail = (asset: Asset) => {
    setSelectedAsset(asset);
    setAssetDetailOpen(true);
  };

  // Utilities
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString();
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getCanvasSize = (design: Design): string => {
    try {
      const parsed = JSON.parse(design.data);
      if (parsed.canvasSize) {
        return `${parsed.canvasSize.width} × ${parsed.canvasSize.height}`;
      }
    } catch {
      // Ignore parse errors
    }
    return "Unknown size";
  };

  const query = searchQuery.trim();

  return (
    <Page>
      <PageHeader description="Your designs, 3D imprints, and uploaded images." title="My Library" />

      <Tabs className="gap-6" onValueChange={setActiveTab} value={activeTab}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="w-full sm:w-fit">
            <TabsTrigger className="sm:px-4" value="designs">
              Designs
            </TabsTrigger>
            <TabsTrigger className="sm:px-4" value="imprints">
              Imprints
            </TabsTrigger>
            <TabsTrigger className="sm:px-4" value="assets">
              Assets
            </TabsTrigger>
          </TabsList>
          <div className="flex w-full gap-2 sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                aria-label={`Search ${activeTab}`}
                className="pl-9"
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${activeTab}…`}
                type="search"
                value={searchQuery}
              />
            </div>
            {activeTab === "designs" && (
              <Button asChild>
                <Link params={{ id: "new" }} to="/designer/$id">
                  <Plus data-icon="inline-start" />
                  New Design
                </Link>
              </Button>
            )}
            {activeTab === "imprints" && (
              <Button asChild>
                <Link params={{ id: "new" }} to="/imprinter/$id">
                  <Plus data-icon="inline-start" />
                  New Imprint
                </Link>
              </Button>
            )}
            {activeTab === "assets" && (
              <Button onClick={() => setUploadDialogOpen(true)}>
                <Upload data-icon="inline-start" />
                Upload Asset
              </Button>
            )}
          </div>
        </div>

        <TabsContent value="designs">
          {designsLoading ? (
            <GridSkeleton />
          ) : filteredDesigns.length === 0 ? (
            <LibraryEmpty
              description="Designs you create are saved here."
              icon={FileImage}
              kind="Designs"
              query={query}
            />
          ) : (
            <ul className={gridStyle}>
              {filteredDesigns.map((design) => {
                const size = getCanvasSize(design);
                return (
                  <LibraryCard
                    details={[...(size === "Unknown size" ? [] : [size]), formatDate(design.updatedAt)]}
                    image={
                      design.preview ? (
                        <img alt="" className="size-full object-cover" src={design.preview} />
                      ) : (
                        <FileImage aria-hidden className="size-10" strokeWidth={1.25} />
                      )
                    }
                    key={design.id}
                    menu={
                      <DropdownMenuGroup>
                        <DropdownMenuItem asChild>
                          <Link params={{ id: design.id }} to="/designer/$id">
                            <Pencil />
                            Edit
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleOpenRenameDesign(design)}>
                          <Edit3 />
                          Rename
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDuplicateDesign(design)}>
                          <Copy />
                          Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => handleOpenDeleteDesign(design)} variant="destructive">
                          <Trash2 />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuGroup>
                    }
                    name={design.name}
                    title={
                      <Link className={libraryCardAction} params={{ id: design.id }} to="/designer/$id">
                        {design.name}
                      </Link>
                    }
                  />
                );
              })}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="imprints">
          {imprintsLoading ? (
            <GridSkeleton />
          ) : filteredImprints.length === 0 ? (
            <LibraryEmpty
              description="Imprints show a design on a 3D product."
              icon={Box}
              kind="Imprints"
              query={query}
            />
          ) : (
            <ul className={gridStyle}>
              {filteredImprints.map((imprint) => (
                <LibraryCard
                  details={[
                    ...(imprint.productName ? [imprint.productName] : []),
                    `$${imprint.customizationPrice.toFixed(2)} customization`,
                    formatDate(imprint.updatedAt),
                  ]}
                  image={
                    imprint.previewId ? (
                      <FallbackImage
                        alt=""
                        className="size-full object-cover"
                        src={`/assets/${imprint.previewId}/view`}
                      />
                    ) : (
                      <Box aria-hidden className="size-10" strokeWidth={1.25} />
                    )
                  }
                  key={imprint.id}
                  menu={
                    <DropdownMenuGroup>
                      <DropdownMenuItem asChild>
                        <Link params={{ id: imprint.id }} to="/imprinter/$id">
                          <Pencil />
                          Edit
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => setPendingDelete({ kind: "imprint", item: imprint })}
                        variant="destructive"
                      >
                        <Trash2 />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  }
                  name={imprint.name}
                  title={
                    <Link className={libraryCardAction} params={{ id: imprint.id }} to="/imprinter/$id">
                      {imprint.name}
                    </Link>
                  }
                />
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="assets">
          {assetsLoading ? (
            <GridSkeleton />
          ) : filteredAssets.length === 0 ? (
            <LibraryEmpty
              description="Images you upload are ready to use in your designs."
              icon={ImageIcon}
              kind="Assets"
              query={query}
            />
          ) : (
            <ul className={gridStyle}>
              {filteredAssets.map((asset) => (
                <LibraryCard
                  badge={
                    asset.isGenerated && (
                      <Badge>
                        <Sparkles />
                        AI Generated
                      </Badge>
                    )
                  }
                  details={[formatFileSize(asset.size), formatDate(asset.createdAt)]}
                  image={
                    imageUrls[asset.id] ? (
                      <FallbackImage alt="" className="size-full object-cover" src={imageUrls[asset.id]} />
                    ) : (
                      <ImageIcon aria-hidden className="size-10" strokeWidth={1.25} />
                    )
                  }
                  key={asset.id}
                  menu={
                    <DropdownMenuGroup>
                      <DropdownMenuItem asChild>
                        <a href={imageUrls[asset.id]} rel="noopener noreferrer" target="_blank">
                          <Download />
                          Download
                        </a>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => setPendingDelete({ kind: "asset", item: asset })}
                        variant="destructive"
                      >
                        <Trash2 />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  }
                  name={asset.name}
                  title={
                    <button className={libraryCardAction} onClick={() => openAssetDetail(asset)} type="button">
                      {asset.name}
                    </button>
                  }
                />
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      {/* Rename Dialog */}
      <Dialog onOpenChange={setRenameDialogOpen} open={renameDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Design</DialogTitle>
            <DialogDescription>Change its name and description.</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="name">Name</FieldLabel>
              <Input id="name" onChange={(e) => setNewName(e.target.value)} value={newName} />
            </Field>
            <Field>
              <FieldLabel htmlFor="description">Description (Optional)</FieldLabel>
              <Textarea
                id="description"
                onChange={(e) => setNewDescription(e.target.value)}
                rows={3}
                value={newDescription}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button onClick={() => setRenameDialogOpen(false)} variant="outline">
              Cancel
            </Button>
            <Button disabled={!newName.trim()} onClick={handleRenameDesign}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        action="Delete"
        description={`"${selectedDesign?.name}" will be deleted. This cannot be undone.`}
        onConfirm={handleDeleteDesign}
        onOpenChange={setDeleteDialogOpen}
        open={deleteDialogOpen}
        title="Delete Design"
      />

      <ConfirmDialog
        action="Delete"
        description={`"${pendingDelete?.item.name}" will be deleted. This cannot be undone.`}
        onConfirm={() => {
          if (pendingDelete?.kind === "imprint") void handleDeleteImprint(pendingDelete.item);
          else if (pendingDelete) void handleDeleteAsset(pendingDelete.item);
        }}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        open={pendingDelete !== null}
        title={pendingDelete?.kind === "imprint" ? "Delete Imprint" : "Delete Asset"}
      />

      {/* Upload Dialog */}
      <Dialog onOpenChange={setUploadDialogOpen} open={uploadDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Asset</DialogTitle>
            <DialogDescription>Choose an image to use in your designs.</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="file">File</FieldLabel>
              <Input
                accept="image/*"
                id="file"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                type="file"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="upload-description">Description (Optional)</FieldLabel>
              <Textarea
                id="upload-description"
                onChange={(e) => setUploadDescription(e.target.value)}
                rows={3}
                value={uploadDescription}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button disabled={uploading} onClick={() => setUploadDialogOpen(false)} variant="outline">
              Cancel
            </Button>
            <Button disabled={!uploadFile || uploading} onClick={handleUploadAsset}>
              {uploading && <Spinner data-icon="inline-start" />}
              {uploading ? "Uploading…" : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Asset Detail Dialog */}
      <Dialog onOpenChange={setAssetDetailOpen} open={assetDetailOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedAsset?.name}</DialogTitle>
            {selectedAsset?.description && <DialogDescription>{selectedAsset.description}</DialogDescription>}
          </DialogHeader>
          {selectedAsset && (
            <div className="flex flex-col gap-4">
              <div className="relative aspect-video overflow-hidden rounded-lg bg-muted">
                {imageUrls[selectedAsset.id] && (
                  <FallbackImage
                    alt={selectedAsset.name}
                    className="size-full object-contain"
                    src={imageUrls[selectedAsset.id]}
                  />
                )}
              </div>
              <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-muted-foreground">Type</dt>
                  <dd className="font-medium wrap-anywhere">{selectedAsset.type}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Size</dt>
                  <dd className="font-medium wrap-anywhere">{formatFileSize(selectedAsset.size)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Created</dt>
                  <dd className="font-medium wrap-anywhere">{formatDate(selectedAsset.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Generated</dt>
                  <dd className="font-medium wrap-anywhere">{selectedAsset.isGenerated ? "Yes" : "No"}</dd>
                </div>
              </dl>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setAssetDetailOpen(false)} variant="outline">
              Close
            </Button>
            {selectedAsset && (
              <Button asChild>
                <a href={imageUrls[selectedAsset.id]} rel="noopener noreferrer" target="_blank">
                  <Download data-icon="inline-start" />
                  Download
                </a>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}

const gridStyle = "grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4";

function GridSkeleton() {
  return (
    <div aria-busy className={gridStyle}>
      {Array.from({ length: 8 }, (_, i) => (
        <div className="flex flex-col gap-3" key={i}>
          <Skeleton className="aspect-square w-full rounded-xl" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}

function LibraryEmpty({
  description,
  icon: Icon,
  kind,
  query,
}: {
  description: string;
  icon: LucideIcon;
  kind: string;
  query: string;
}) {
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyTitle>{query ? `No ${kind} Found` : `No ${kind} Yet`}</EmptyTitle>
        <EmptyDescription>{query ? `Nothing matches "${query}".` : description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

export const Route = createFileRoute("/(platform)/library")({
  component: LibraryPage,
  head: () => pageHead("My Library"),
});
