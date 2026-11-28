import { z } from "zod";
import { HttpError, parseBody, route } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { saveParsedTvuSchedule, syncScheduleFromTvuPortal, type TvuRawPayloads } from "@/lib/services/tvu-portal";

const tvuSyncSchema = z.object({
  consent: z.literal(true, { message: "Cần có sự đồng ý của sinh viên trước khi truy cập ttsv.tvu.edu.vn." }),
  username: z.string().trim().min(3, "Vui lòng nhập Mã số sinh viên.").max(40),
  password: z.string().max(200).optional(),
  clientPayload: z.custom<TvuRawPayloads>().optional(),
});

export const POST = route("MEMBER", async (req, { user }) => {
  const rl = await rateLimit(`tvu-sync:${user.id}`, 10, 10 * 60_000);
  if (!rl.ok) {
    throw new HttpError(429, "Bạn đã thử kết nối quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.");
  }
  const body = await parseBody(req, tvuSyncSchema);
  if (body.clientPayload?.tkbData) {
    return saveParsedTvuSchedule(body.username, body.clientPayload, user);
  }
  if (!body.password) {
    throw new HttpError(400, "Vui lòng nhập mật khẩu ttsv.tvu.edu.vn.");
  }
  return syncScheduleFromTvuPortal(body.username, body.password, user);
});
