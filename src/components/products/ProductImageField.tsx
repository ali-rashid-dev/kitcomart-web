"use client";

import Image from "next/image";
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
  const imageSrc = getSupportedImageSrc(value);

  return (
    <div className="space-y-3">
      <div className={`relative flex aspect-video items-center justify-center overflow-hidden rounded-[10px] border bg-muted ${variant === "dashed" ? "max-w-none border-2 border-dashed border-border bg-background" : "max-w-sm"}`}>
        {imageSrc ? (
          <Image src={imageSrc} alt="Product image preview" fill className="object-cover" unoptimized />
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
      <Input
        type="url"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="https://example.com/image.png"
        disabled={disabled}
      />
      <UploadButton
        endpoint="productImageUploader"
        disabled={disabled}
        onClientUploadComplete={(res) => {
          const uploadedUrl = res?.[0]?.serverData?.imageUrl;
          if (uploadedUrl) {
            onChange(uploadedUrl);
            toast.success("Product image uploaded.");
          }
        }}
        onUploadError={(error: Error) => {
          toast.error(`Upload failed: ${error.message}`);
        }}
      />
    </div>
  );
}
