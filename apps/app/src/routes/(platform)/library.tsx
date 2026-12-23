import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Box,
  Copy,
  Download,
  Edit3,
  FileImage,
  ImageIcon,
  MoreVertical,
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
import { Button } from "#/components/ui/button";
import { Card, CardContent } from "#/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Skeleton } from "#/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { Textarea } from "#/components/ui/textarea";
import { useServer } from "#/lib/providers/server";
import type { Asset } from "#/lib/server/asset";
import type { Design } from "#/lib/server/design";
import type { Imprint } from "#/lib/server/imprint";
import { FallbackImage } from "#/routes/(tools)/-shared/components/fallback-image";

type DesignWithPreview = Design & {
  preview?: string;
};

function LibraryPage() {
  const navigate = useNavigate();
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
      const err = error as Error & { isCopyrightViolation?: boolean };
      if (err.isCopyrightViolation) {
        toast.error(err.message);
      } else {
        toast.error("Failed to upload asset");
      }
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

  return (
    <div className="container mx-auto space-y-8 py-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">Library</h1>
        <p className="text-lg text-muted-foreground">Manage your designs, imprints, and assets in one place</p>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search library..."
          value={searchQuery}
        />
      </div>

      {/* Tabs */}
      <Tabs className="space-y-6" onValueChange={setActiveTab} value={activeTab}>
        <TabsList>
          <TabsTrigger className="gap-2" value="designs">
            <FileImage className="h-4 w-4" />
            Designs
            {!designsLoading && <span className="text-xs text-muted-foreground">({filteredDesigns.length})</span>}
          </TabsTrigger>
          <TabsTrigger className="gap-2" value="imprints">
            <Box className="h-4 w-4" />
            Imprints
            {!imprintsLoading && <span className="text-xs text-muted-foreground">({filteredImprints.length})</span>}
          </TabsTrigger>
          <TabsTrigger className="gap-2" value="assets">
            <ImageIcon className="h-4 w-4" />
            Assets
            {!assetsLoading && <span className="text-xs text-muted-foreground">({filteredAssets.length})</span>}
          </TabsTrigger>
        </TabsList>

        {/* Designs Tab */}
        <TabsContent className="space-y-6" value="designs">
          <div className="flex items-center justify-between">
            <p className="text-muted-foreground">Create and manage your custom designs</p>
            <Button asChild>
              <Link params={{ id: "new" }} to="/designer/$id">
                <Plus className="mr-2 h-4 w-4" />
                New Design
              </Link>
            </Button>
          </div>

          {designsLoading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Card className="overflow-hidden p-0" key={i}>
                  <Skeleton className="aspect-square w-full" />
                  <div className="p-4">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="mt-3 h-4 w-1/2" />
                  </div>
                </Card>
              ))}
            </div>
          ) : filteredDesigns.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-16">
                <div className="mb-4 rounded-full bg-primary/10 p-4">
                  <FileImage className="h-8 w-8 text-primary" />
                </div>
                <h3 className="mb-2 text-xl font-semibold">{searchQuery ? "No designs found" : "No designs yet"}</h3>
                <p className="mb-6 text-center text-muted-foreground">
                  {searchQuery ? "Try adjusting your search query" : "Create your first design to get started"}
                </p>
                {!searchQuery && (
                  <Button asChild>
                    <Link params={{ id: "new" }} to="/designer/$id">
                      <Plus className="mr-2 h-4 w-4" />
                      Create Your First Design
                    </Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredDesigns.map((design) => (
                <Card
                  className="group m-0 cursor-pointer gap-0 overflow-hidden p-0 transition-all hover:border-primary/50 hover:shadow-lg"
                  key={design.id}
                  onClick={() => navigate({ to: "/designer/$id", params: { id: design.id } })}
                >
                  <div className="relative aspect-square overflow-hidden bg-muted">
                    {design.preview ? (
                      <img
                        alt={design.name}
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                        src={design.preview}
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center">
                        <FileImage className="h-12 w-12 text-muted-foreground" />
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <h3 className="line-clamp-1 font-semibold">{design.name}</h3>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button aria-label="More Actions" className="h-8 w-8 shrink-0" size="icon" variant="ghost">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link params={{ id: design.id }} to="/designer/$id">
                              <Pencil className="mr-2 h-4 w-4" />
                              Edit
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenRenameDesign(design);
                            }}
                          >
                            <Edit3 className="mr-2 h-4 w-4" />
                            Rename
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDuplicateDesign(design);
                            }}
                          >
                            <Copy className="mr-2 h-4 w-4" />
                            Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenDeleteDesign(design);
                            }}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div className="flex items-center justify-between border-t pt-2 text-xs text-muted-foreground">
                      <span className="rounded bg-primary/10 px-2 py-1 font-medium text-primary">
                        {getCanvasSize(design)}
                      </span>
                      <span>{formatDate(design.updatedAt)}</span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Imprints Tab */}
        <TabsContent className="space-y-6" value="imprints">
          <div className="flex items-center justify-between">
            <p className="text-muted-foreground">Configure 3D product imprints for your designs</p>
            <Button asChild>
              <Link params={{ id: "new" }} to="/imprinter/$id">
                <Plus className="mr-2 h-4 w-4" />
                New Imprint
              </Link>
            </Button>
          </div>

          {imprintsLoading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Card className="overflow-hidden" key={i}>
                  <Skeleton className="aspect-square w-full" />
                  <div className="p-3">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="mt-3 h-4 w-1/2" />
                  </div>
                </Card>
              ))}
            </div>
          ) : filteredImprints.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-16">
                <div className="mb-4 rounded-full bg-primary/10 p-4">
                  <Box className="h-8 w-8 text-primary" />
                </div>
                <h3 className="mb-2 text-xl font-semibold">{searchQuery ? "No imprints found" : "No imprints yet"}</h3>
                <p className="mb-6 text-center text-muted-foreground">
                  {searchQuery
                    ? "Try adjusting your search query"
                    : "Create your first imprint to visualize designs on 3D products"}
                </p>
                {!searchQuery && (
                  <Button asChild>
                    <Link params={{ id: "new" }} to="/imprinter/$id">
                      <Plus className="mr-2 h-4 w-4" />
                      Create Your First Imprint
                    </Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredImprints.map((imprint) => (
                <Card
                  className="group m-0 cursor-pointer gap-0 overflow-hidden p-0 transition-all hover:border-primary/50 hover:shadow-lg"
                  key={imprint.id}
                  onClick={() => navigate({ to: "/imprinter/$id", params: { id: imprint.id } })}
                >
                  <div className="relative aspect-square overflow-hidden bg-muted">
                    {imprint.previewId ? (
                      <FallbackImage
                        alt={imprint.name}
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                        src={`/assets/${imprint.previewId}/view`}
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center">
                        <Box className="h-12 w-12 text-muted-foreground" />
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="line-clamp-1 font-semibold">{imprint.name}</h3>
                        {imprint.productName && (
                          <p className="line-clamp-1 text-sm text-muted-foreground">{imprint.productName}</p>
                        )}
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button aria-label="More Actions" className="h-8 w-8 shrink-0" size="icon" variant="ghost">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link params={{ id: imprint.id }} to="/imprinter/$id">
                              <Pencil className="mr-2 h-4 w-4" />
                              Edit
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingDelete({ kind: "imprint", item: imprint });
                            }}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div className="flex items-center justify-between border-t pt-2 text-xs text-muted-foreground">
                      <span className="rounded bg-primary/10 px-2 py-1 font-medium text-primary">
                        ${imprint.customizationPrice.toFixed(2)}
                      </span>
                      <span>{formatDate(imprint.updatedAt)}</span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Assets Tab */}
        <TabsContent className="space-y-6" value="assets">
          <div className="flex items-center justify-between">
            <p className="text-muted-foreground">Upload and manage your image assets</p>
            <Button onClick={() => setUploadDialogOpen(true)}>
              <Upload className="mr-2 h-4 w-4" />
              Upload Asset
            </Button>
          </div>

          {assetsLoading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Card className="overflow-hidden p-0" key={i}>
                  <Skeleton className="aspect-square w-full" />
                  <div className="p-4">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="mt-3 h-4 w-1/2" />
                  </div>
                </Card>
              ))}
            </div>
          ) : filteredAssets.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-16">
                <div className="mb-4 rounded-full bg-primary/10 p-4">
                  <ImageIcon className="h-8 w-8 text-primary" />
                </div>
                <h3 className="mb-2 text-xl font-semibold">{searchQuery ? "No assets found" : "No assets yet"}</h3>
                <p className="mb-6 text-center text-muted-foreground">
                  {searchQuery ? "Try adjusting your search query" : "Upload your first image asset to use in designs"}
                </p>
                {!searchQuery && (
                  <Button onClick={() => setUploadDialogOpen(true)}>
                    <Upload className="mr-2 h-4 w-4" />
                    Upload Your First Asset
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredAssets.map((asset) => (
                <Card
                  className="group m-0 cursor-pointer gap-0 overflow-hidden p-0 transition-all hover:border-primary/50 hover:shadow-lg"
                  key={asset.id}
                  onClick={() => openAssetDetail(asset)}
                >
                  <div className="relative aspect-square overflow-hidden bg-muted">
                    {imageUrls[asset.id] ? (
                      <FallbackImage
                        alt={asset.name}
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                        src={imageUrls[asset.id]}
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center">
                        <ImageIcon className="h-12 w-12 text-muted-foreground" />
                      </div>
                    )}
                    {asset.isGenerated && (
                      <div className="absolute top-2 right-2 rounded-full bg-primary/90 p-1.5">
                        <Sparkles className="h-3 w-3 text-white" />
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <h3 className="line-clamp-1 font-semibold">{asset.name}</h3>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button aria-label="More Actions" className="h-8 w-8 shrink-0" size="icon" variant="ghost">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <a href={imageUrls[asset.id]} rel="noopener noreferrer" target="_blank">
                              <Download className="mr-2 h-4 w-4" />
                              Download
                            </a>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingDelete({ kind: "asset", item: asset });
                            }}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div className="flex items-center justify-between border-t pt-2 text-xs text-muted-foreground">
                      <span className="rounded bg-primary/10 px-2 py-1 font-medium text-primary">
                        {formatFileSize(asset.size)}
                      </span>
                      <span>{formatDate(asset.createdAt)}</span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Rename Dialog */}
      <Dialog onOpenChange={setRenameDialogOpen} open={renameDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Design</DialogTitle>
            <DialogDescription>Update the name and description of your design</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Enter design name"
                value={newName}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Enter design description (optional)"
                rows={3}
                value={newDescription}
              />
            </div>
          </div>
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
            <DialogDescription>Upload an image to use in your designs</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="file">File</Label>
              <Input
                accept="image/*"
                id="file"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                type="file"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="upload-description">Description</Label>
              <Textarea
                id="upload-description"
                onChange={(e) => setUploadDescription(e.target.value)}
                placeholder="Enter asset description (optional)"
                rows={3}
                value={uploadDescription}
              />
            </div>
          </div>
          <DialogFooter>
            <Button disabled={uploading} onClick={() => setUploadDialogOpen(false)} variant="outline">
              Cancel
            </Button>
            <Button disabled={!uploadFile || uploading} onClick={handleUploadAsset}>
              {uploading ? "Uploading..." : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Asset Detail Dialog */}
      <Dialog onOpenChange={setAssetDetailOpen} open={assetDetailOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedAsset?.name}</DialogTitle>
            {selectedAsset?.description && <DialogDescription>{selectedAsset.description}</DialogDescription>}
          </DialogHeader>
          {selectedAsset && (
            <div className="space-y-4">
              <div className="relative aspect-video overflow-hidden rounded-lg bg-muted">
                {imageUrls[selectedAsset.id] && (
                  <FallbackImage
                    alt={selectedAsset.name}
                    className="size-full object-contain"
                    src={imageUrls[selectedAsset.id]}
                  />
                )}
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Type:</span>
                  <p className="font-medium">{selectedAsset.type}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Size:</span>
                  <p className="font-medium">{formatFileSize(selectedAsset.size)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Created:</span>
                  <p className="font-medium">{formatDate(selectedAsset.createdAt)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Generated:</span>
                  <p className="font-medium">{selectedAsset.isGenerated ? "Yes" : "No"}</p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setAssetDetailOpen(false)} variant="outline">
              Close
            </Button>
            {selectedAsset && (
              <Button asChild>
                <a href={imageUrls[selectedAsset.id]} rel="noopener noreferrer" target="_blank">
                  <Download className="mr-2 h-4 w-4" />
                  Download
                </a>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const Route = createFileRoute("/(platform)/library")({
  component: LibraryPage,
});
