import { ApiError, write } from "@/lib/api";
import { saveAvatar, slugify } from "@/lib/avatars";
import { detectType, MAX_FILE_BYTES } from "@/lib/files";

const MAX_AVATAR_BYTES = 4 * 1024 * 1024;

export const POST = write(async (req) => {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_FILE_BYTES) throw new ApiError(413, "A kép túl nagy.");
  const form = await req.formData().catch(() => null);
  const slug = slugify(String(form?.get("slug") ?? ""));
  const upload = form?.get("file");
  if (!slug) throw new ApiError(400, "Adj nevet a logónak.");
  if (!(upload instanceof File)) throw new ApiError(400, "Nem érkezett kép.");
  if (upload.size > MAX_AVATAR_BYTES) throw new ApiError(413, "A logó legfeljebb 4 MB lehet.");

  const bytes = Buffer.from(await upload.arrayBuffer());
  const type = detectType(bytes);
  if (!type || type.mime === "application/pdf") throw new ApiError(415, "Csak JPG, PNG és WebP tölthető fel.");
  await saveAvatar(slug, bytes);
  return { slug };
});
