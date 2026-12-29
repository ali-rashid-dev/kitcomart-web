import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { uploadProductImage } from "@/lib/product-image";
import { deleteUploadThingFile } from "@/lib/uploadthing-server";

const f = createUploadthing();

const auth = async (req: Request, allowSeller = false) => {
  try {
    const session = await getSession();
    
    if (!session?.user) {
      return null;
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { role: true, banned: true },
    });

    if (
      !dbUser ||
      dbUser.banned ||
      dbUser.role !== "ADMIN" &&
      !(allowSeller && dbUser.role === "SELLER")
    ) {
      return null;
    }

    return { id: session.user.id };
  } catch {
    return null;
  }
};

// FileRouter for your app, can contain multiple FileRoutes
export const ourFileRouter = {
  // Define as many FileRoutes as you like, each with a unique routeSlug
  imageUploader: f({
    image: {
      /**
       * For full list of options and defaults, see the File Route API reference
       * @see https://docs.uploadthing.com/file-routes#route-config
       */
      maxFileSize: "2MB",
      maxFileCount: 1,
    },
  })
    // Set permissions and file types for this FileRoute
    .middleware(async ({ req }) => {
      // This code runs on your server before upload
      const user = await auth(req, true);

      // If you throw, the user will not be able to upload
      if (!user) throw new UploadThingError("Unauthorized");

      // Whatever is returned here is accessible in onUploadComplete as `metadata`
      return { userId: user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      // This code RUNS ON YOUR SERVER after upload
      console.log("Upload complete for userId:", metadata.userId);

      console.log("file url", file.ufsUrl);

      // !!! Whatever is returned here is sent to the clientside `onClientUploadComplete` callback
      return { uploadedBy: metadata.userId };
    }),

  productImageUploader: f(
    {
      image: {
        maxFileSize: "2MB",
        maxFileCount: 1,
      },
    },
    { awaitServerData: false },
  )
    .middleware(async ({ req }) => {
      const user = await auth(req, true);
      if (!user) throw new UploadThingError("Unauthorized");
      return { userId: user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      try {
        const imageUrl = await uploadProductImage(file.ufsUrl, true);
        return { uploadedBy: metadata.userId, imageUrl };
      } catch (error) {
        console.error("[ProductImages] Failed to optimize product image.", error);
        await deleteUploadThingFile(file.key);
        throw new UploadThingError("Image optimization failed. Please try uploading the image again.");
      }
    }),

  /** Admin-only uploader for advertising banners. */
  bannerImageUploader: f({
    image: {
      maxFileSize: "4MB",
      maxFileCount: 1,
    },
  })
    .middleware(async ({ req }) => {
      const user = await auth(req);
      if (!user) throw new UploadThingError("Unauthorized");
      return { userId: user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      console.log("[AdBanner] Upload complete for userId:", metadata.userId);
      console.log("[AdBanner] file url", file.ufsUrl);
      return { uploadedBy: metadata.userId, url: file.ufsUrl };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
