import { HttpError, route } from "@/lib/api";
import {
  createScheduleItem,
  importScheduleFromFile,
  listAllSchedules,
  reloadFromBuiltInFile,
  scheduleInput,
} from "@/lib/services/ai-assistant";

export const GET = route("MEMBER", async () => listAllSchedules());

export const POST = route("ADMIN", async (req, { user }) => {
  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => {
      throw new HttpError(400, "Dữ liệu tải lên không hợp lệ.");
    });
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Vui lòng chọn tệp Excel, CSV hoặc JSON.");
    const replaceAll = form.get("replaceAll") === "true";
    return importScheduleFromFile(file, replaceAll, user);
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (body.action === "reload-default") {
    return reloadFromBuiltInFile(user);
  }

  const parsed = scheduleInput.parse(body);
  return createScheduleItem(parsed, user);
});
