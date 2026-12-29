import sharp from "sharp";
import { UTApi, UTFile } from "uploadthing/server";
import { deleteUploadThingFile } from "@/lib/uploadthing-server";

const utapi = new UTApi();
const maxSourceBytes = 2 * 1024 * 1024;
const allowedUploadHosts = new Set([
  "utfs.io",
  "ufs.sh",
  "uploadthing-prod.s3.us-west-2.amazonaws.com",
]);

export async function buildProductImage(source: Uint8Array) {
  const image = sharp(source, { limitInputPixels: 40_000_000 }).rotate();
  const metadata = await image.metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error("The uploaded image has invalid dimensions.");
  }

  return sharp(source, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 })
    .toBuffer();
}

export async function uploadProductImage(
  sourceUrl: string,
  keepSource = false,
): Promise<string> {
  const url = new URL(sourceUrl);
  if (
    url.protocol !== "https:" ||
    (!allowedUploadHosts.has(url.hostname) && !url.hostname.endsWith(".ufs.sh"))
  ) {
    throw new Error("The uploaded image is not hosted by UploadThing.");
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not download the uploaded image (HTTP ${response.status}).`);
  }
  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxSourceBytes) {
    throw new Error("The uploaded image exceeds the processing size limit.");
  }

  const source = new Uint8Array(await response.arrayBuffer());
  if (source.byteLength > maxSourceBytes) {
    throw new Error("The uploaded image exceeds the processing size limit.");
  }

  const optimizedImage = await buildProductImage(source);
  const result = await utapi.uploadFiles(
    new UTFile(
      [new Uint8Array(optimizedImage)],
      `product-${Date.now()}.webp`,
      { type: "image/webp" },
    ),
  );
  if (result.error || !result.data) {
    throw new Error("UploadThing could not store the optimized product images.");
  }

  if (!keepSource) {
    if (!(await deleteUploadThingFile(sourceUrl))) {
      console.error("[ProductImages] Optimized image uploaded, but the original file could not be deleted.");
    }
  }

  return result.data.ufsUrl;
}
