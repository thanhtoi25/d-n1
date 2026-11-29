import { z } from "zod";
import { HttpError, parseBody, route } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import {
  deleteSavedTvuAccount,
  getSavedTvuAccountStatus,
  saveParsedTvuSchedule,
  syncScheduleFromTvuPortal,
  syncUsingSavedTvuAccount,
  type TvuRawPayloads,
} from "@/lib/services/tvu-portal";

const tvuSyncSchema = z.object({
  consent: z.boolean().optional(),
  useSaved: z.boolean().optional(),
  remember: z.boolean().optional().default(true),
  username: z.string().trim().max(40).optional(),
  password: z.string().max(200).optional(),
  clientPayload: z.custom<TvuRawPayloads>().optional(),
});

export const GET = route("MEMBER", async (_req, { user }) => getSavedTvuAccountStatus(user.id));

export const POST = route("MEMBER", async (req, { user }) => {
  const rl = await rateLimit(`tvu-sync:${user.id}`, 12, 10 * 60_000);
  if (!rl.ok) {
    throw new HttpError(429, "Bạn đã thử kết nối quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.");
  }
  const body = await parseBody(req, tvuSyncSchema);

  // Làm mới nhanh bằng tài khoản đã lưu mã hóa (không hỏi lại mật khẩu)
  if (body.useSaved) {
    return syncUsingSavedTvuAccount(user);
  }

  if (body.consent !== true) {
    throw new HttpError(400, "Cần có sự đồng ý của sinh viên trước khi truy cập ttsv.tvu.edu.vn.");
  }
  if (!body.username || body.username.length < 3) {
    throw new HttpError(400, "Vui lòng nhập Mã số sinh viên.");
  }

  if (body.clientPayload?.tkbData) {
    return saveParsedTvuSchedule(body.username, body.clientPayload, user, {
      passwordToSave: body.password,
      remember: body.remember,
    });
  }

  if (!body.password) {
    throw new HttpError(400, "Vui lòng nhập mật khẩu ttsv.tvu.edu.vn.");
  }
  return syncScheduleFromTvuPortal(body.username, body.password, user, body.remember);
});

export const DELETE = route("MEMBER", async (_req, { user }) => deleteSavedTvuAccount(user.id));
