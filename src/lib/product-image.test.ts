import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";

import { buildProductImage } from "./product-image";

test("product image is resized to a single WebP file", async () => {
  const source = await sharp({
    create: {
      width: 1600,
      height: 1000,
      channels: 3,
      background: { r: 34, g: 128, b: 72 },
    },
  })
    .png()
    .toBuffer();

  const optimizedImage = await buildProductImage(source);
  const optimizedMetadata = await sharp(optimizedImage).metadata();

  assert.equal(optimizedMetadata.format, "webp");
  assert.ok(optimizedMetadata.width! <= 1200);
  assert.ok(optimizedMetadata.height! <= 1200);
  assert.ok(optimizedImage.byteLength < source.byteLength);
});
