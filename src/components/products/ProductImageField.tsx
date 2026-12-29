"use client";

import { useEffect, useRef, useState } from "react";
import { ImageIcon, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UploadButton } from "@/lib/uploadthing";
import { getSupportedImageSrc } from "@/lib/image";

export function ProductImageField({
  value,
  onChange,
  disabled = false,
  variant = "default",
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  variant?: "default" | "dashed";
}) {
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [previewStatus, setPreviewStatus] = useState<string | null>(null);
  const editGeneration = useRef(0);
  const uploadStartGeneration = useRef(0);
  const blobPreview = useRef<string | null>(null);
  const uploadedUrlFailed = useRef(false);
  const imageSrc = localPreview ?? getSupportedImageSrc(value);

  useEffect(() => () => {
    if (blobPreview.current?.startsWith("blob:")) URL.revokeObjectURL(blobPreview.current);
  }, []);

  function parseServerImageUrl(serverData: unknown): string | undefined {
    let current = serverData;
    for (let depth = 0; depth < 3; depth += 1) {
      if (typeof current === "string") {
        try {
          current = JSON.parse(current) as unknown;
        } catch {
          return undefined;
        }
        continue;
      }
      if (
        current &&
        typeof current === "object" &&
        "imageUrl" in current &&
        typeof current.imageUrl === "string"
      ) {
        return current.imageUrl;
      }
      return undefined;
    }

    return undefined;
  }

  function clearBlobPreview() {
    if (blobPreview.current?.startsWith("blob:")) URL.revokeObjectURL(blobPreview.current);
    blobPreview.current = null;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div className={`relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border bg-muted ${variant === "dashed" ? "border-2 border-dashed border-border bg-background" : ""}`}>
          {imageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageSrc}
              alt="Product image preview"
              className="size-full object-cover"
              onLoad={() => {
                if (!uploadedUrlFailed.current) setPreviewStatus("Preview loaded.");
              }}
              onError={() => {
                if (blobPreview.current) {
                  uploadedUrlFailed.current = true;
                  setLocalPreview(blobPreview.current);
                  setPreviewStatus("Uploaded URL failed; selected-file preview is shown.");
                } else {
                  uploadedUrlFailed.current = false;
                  setPreviewStatus("Preview URL could not be loaded.");
                }
              }}
            />
          ) : (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <ImageIcon className="size-5" />
              No image selected
            </div>
          )}
          {value && (
            <Button
              type="button"
              size="icon"
              variant="destructive"
              className="absolute right-2 top-2 size-8"
              onClick={() => {
                editGeneration.current += 1;
                clearBlobPreview();
                uploadedUrlFailed.current = false;
                setLocalPreview(null);
                onChange("");
              }}
              disabled={disabled}
              aria-label="Remove product image"
            >
              <X className="size-4" />
            </Button>
          )}
        </div>
        <UploadButton
          endpoint="productImageUploader"
          disabled={disabled}
          className="w-auto"
          appearance={{
            container: "w-auto",
            button: "h-9 rounded-[10px] bg-secondary px-3 text-xs text-secondary-foreground hover:bg-secondary/90",
            allowedContent: "hidden",
          }}
          content={{
            button: ({ isUploading, uploadProgress }) =>
              isUploading ? `Uploading ${Math.round(uploadProgress)}%` : "Upload image",
          }}
          onBeforeUploadBegin={(files) => {
            console.log("[ProductImage] Upload began", files[0]?.name);
            uploadStartGeneration.current = editGeneration.current;
            uploadedUrlFailed.current = false;
            setUploadStatus("Uploading selected image...");
            clearBlobPreview();
            blobPreview.current = URL.createObjectURL(files[0]);
            setLocalPreview(blobPreview.current);
            return files;
          }}
          onClientUploadComplete={(res) => {
            console.log("[ProductImage] Upload response", res);
            if (uploadStartGeneration.current !== editGeneration.current) {
              setUploadStatus("Upload finished, but your edited URL was kept.");
              return;
            }
            const rawServerData = (res?.[0] as unknown as { serverData?: unknown })?.serverData;
            const serverImageUrl = parseServerImageUrl(rawServerData);
            const uploadedUrl =
              serverImageUrl ??
              res?.[0]?.ufsUrl ??
              res?.[0]?.url;
            console.log("[ProductImage] Extracted URL", uploadedUrl);
            if (uploadedUrl) {
              setLocalPreview(uploadedUrl);
              setUploadStatus(`Uploaded URL: ${uploadedUrl}`);
              onChange(uploadedUrl);
              toast.success("Product image uploaded.");
            } else {
              setUploadStatus("Upload completed, but no image URL was returned.");
              toast.error("Upload completed, but the image URL was not returned.");
            }
          }}
          onUploadError={(error: Error) => {
            console.error("[ProductImage] Upload error", error);
            setLocalPreview(null);
            setUploadStatus(`Upload failed: ${error.message}`);
            toast.error(`Upload failed: ${error.message}`);
          }}
        />
      </div>
      <Input
        type="url"
        value={value}
        onChange={(event) => {
          editGeneration.current += 1;
          clearBlobPreview();
          uploadedUrlFailed.current = false;
          setLocalPreview(null);
          onChange(event.target.value);
        }}
        placeholder="https://example.com/image.png"
        disabled={disabled}
      />
      {uploadStatus && (
        <p role="status" className="break-all text-xs text-text-secondary">{uploadStatus}</p>
      )}
      {previewStatus && (
        <p role="status" className="break-all text-xs text-text-secondary">{previewStatus}</p>
      )}
    </div>
  );
}
