"use client";

import { ImageIcon, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
  const imageSrc = getSupportedImageSrc(value);

  return (
    <div className="flex items-center gap-3">
      <div className={`relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border bg-muted ${variant === "dashed" ? "border-2 border-dashed border-border bg-background" : ""}`}>
        {imageSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageSrc} alt="Product image preview" className="size-full object-cover" />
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
            onClick={() => onChange("")}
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
        content={{ button: "Upload image" }}
        onClientUploadComplete={(res) => {
          const uploadedUrl =
            res?.[0]?.serverData?.imageUrl ??
            res?.[0]?.ufsUrl ??
            res?.[0]?.url;
          if (uploadedUrl) {
            onChange(uploadedUrl);
            toast.success("Product image uploaded.");
          } else {
            toast.error("Upload completed, but the image URL was not returned.");
          }
        }}
        onUploadError={(error: Error) => {
          toast.error(`Upload failed: ${error.message}`);
        }}
      />
    </div>
  );
}
