import { ApiError, readBody, write } from "@/lib/api";
import { setHead } from "@/lib/avatars";

export const PUT = write(async (req) => {
  const { head } = await readBody(req);
  if (typeof head !== "string") throw new ApiError(400, "Hibás kérés.");
  setHead(head);
});
