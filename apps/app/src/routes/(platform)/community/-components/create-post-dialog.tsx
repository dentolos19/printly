import { ImagePlusIcon, SparklesIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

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
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Spinner } from "#/components/ui/spinner";
import { Switch } from "#/components/ui/switch";
import { Textarea } from "#/components/ui/textarea";
import { useServer } from "#/lib/providers/server";
import { PostStatus } from "#/lib/server/community";

interface CreatePostDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPostCreated: () => void;
}

export function CreatePostDialog({ open, onOpenChange, onPostCreated }: CreatePostDialogProps) {
  const { api } = useServer();
  const [caption, setCaption] = useState("");
  const [_file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadedAssetId, setUploadedAssetId] = useState<string | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [generatingCaption, setGeneratingCaption] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [isNsfw, setIsNsfw] = useState(false);
  const [contentWarning, setContentWarning] = useState("");

  const handleAddTag = () => {
    const newTag = tagInput
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    if (newTag && !tags.includes(newTag) && tags.length < 10) {
      setTags((prev) => [...prev, newTag]);
      setTagInput("");
    }
  };

  const handleRemoveTag = (tag: string) => {
    setTags((prev) => prev.filter((t) => t !== tag));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      const reader = new FileReader();
      reader.onload = () => setPreview(reader.result as string);
      reader.readAsDataURL(selectedFile);

      // Upload the image immediately to get the asset ID for AI caption
      try {
        const asset = await api.asset.uploadAsset(selectedFile);
        setUploadedAssetId(asset.id);
      } catch {
        toast.error("Failed to upload image");
        setFile(null);
        setPreview(null);
      }
    }
  };

  const handleGenerateCaption = async () => {
    if (!uploadedAssetId) {
      toast.error("Please upload a photo first");
      return;
    }

    setGeneratingCaption(true);
    try {
      const response = await api.community.generateCaption({
        photoId: uploadedAssetId,
        prompt: aiPrompt.trim() || undefined,
      });
      setCaption(response.caption);
      toast.success("Caption generated!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to generate caption");
    } finally {
      setGeneratingCaption(false);
    }
  };

  const handleClearPhoto = () => {
    setFile(null);
    setPreview(null);
    setUploadedAssetId(null);
    setAiPrompt("");
  };

  const handleSubmit = async () => {
    if (!uploadedAssetId || !caption.trim()) {
      toast.error("Please add a photo and caption");
      return;
    }

    setSubmitting(true);
    try {
      // Create the post with already-uploaded asset
      await api.community.createPost({
        caption: caption.trim(),
        photoId: uploadedAssetId,
        postStatus: PostStatus.Published,
        tags: tags.length > 0 ? tags : undefined,
        isNsfw: isNsfw || undefined,
        contentWarning: contentWarning.trim() || undefined,
      });

      toast.success("Post created successfully!");
      onOpenChange(false);
      onPostCreated();
      setCaption("");
      setFile(null);
      setPreview(null);
      setUploadedAssetId(null);
      setAiPrompt("");
      setTags([]);
      setTagInput("");
      setIsNsfw(false);
      setContentWarning("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create post");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create Post</DialogTitle>
          <DialogDescription>Share a design with the community.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          {/* Photo upload */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="post-photo">Photo</Label>
            {preview ? (
              <div className="relative">
                <img alt="Preview" className="max-h-80 w-full rounded-lg bg-muted object-contain" src={preview} />
                <Button
                  aria-label="Remove Photo"
                  className="absolute top-2 right-2"
                  onClick={handleClearPhoto}
                  size="icon"
                  variant="secondary"
                >
                  <XIcon />
                </Button>
              </div>
            ) : (
              <label className="flex h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-input text-sm text-muted-foreground transition-colors hover:bg-muted has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
                <ImagePlusIcon aria-hidden className="size-6" />
                Choose a photo
                <input accept="image/*" className="sr-only" id="post-photo" onChange={handleFileChange} type="file" />
              </label>
            )}
          </div>

          {/* Caption */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="post-caption">Caption</Label>
              {uploadedAssetId && (
                <Button
                  disabled={generatingCaption}
                  onClick={handleGenerateCaption}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {generatingCaption ? (
                    <>
                      <Spinner data-icon="inline-start" />
                      Generating…
                    </>
                  ) : (
                    <>
                      <SparklesIcon data-icon="inline-start" />
                      Generate with AI
                    </>
                  )}
                </Button>
              )}
            </div>
            <Textarea onChange={(e) => setCaption(e.target.value)} id="post-caption" rows={3} value={caption} />
          </div>

          {/* AI Prompt (optional) */}
          {uploadedAssetId && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="post-guidance">AI Guidance (Optional)</Label>
              <Input
                id="post-guidance"
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Fun and casual"
                value={aiPrompt}
              />
              <p className="text-xs text-muted-foreground">Describe the tone you want for the caption.</p>
            </div>
          )}

          {/* Tags */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="post-tags">Tags</Label>
            <div className="flex gap-2">
              <Input
                id="post-tags"
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                value={tagInput}
              />
              <Button disabled={!tagInput.trim()} onClick={handleAddTag} type="button" variant="outline">
                Add
              </Button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {tags.map((tag) => (
                  <Badge className="gap-1" key={tag} variant="secondary">
                    #{tag}
                    <button
                      aria-label={`Remove ${tag}`}
                      className="-mr-1 flex size-4 items-center justify-center rounded-full outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => handleRemoveTag(tag)}
                      type="button"
                    >
                      <XIcon className="size-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
            <p className="text-xs text-muted-foreground">Press Enter or comma to add. Max 10 tags.</p>
          </div>

          {/* NSFW & Content Warning */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <Label htmlFor="nsfw-toggle">Mark as NSFW</Label>
                <p className="text-xs text-muted-foreground">The photo is blurred until people choose to see it.</p>
              </div>
              <Switch checked={isNsfw} id="nsfw-toggle" onCheckedChange={setIsNsfw} />
            </div>
            {isNsfw && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="post-warning">Content Warning (Optional)</Label>
                <Input
                  id="post-warning"
                  onChange={(e) => setContentWarning(e.target.value)}
                  placeholder="Contains graphic content"
                  value={contentWarning}
                />
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button onClick={() => onOpenChange(false)} variant="outline">
            Cancel
          </Button>
          <Button disabled={submitting || !uploadedAssetId || !caption.trim()} onClick={handleSubmit}>
            {submitting && <Spinner data-icon="inline-start" />}
            Post
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
