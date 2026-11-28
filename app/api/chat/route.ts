import { z } from "zod";
import { HttpError, parseBody, route } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { answerChatQuestion } from "@/lib/services/ai-assistant";

const chatSchema = z.object({
  message: z.string().trim().min(1, "Vui lòng nhập câu hỏi.").max(1000, "Câu hỏi tối đa 1000 ký tự."),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      }),
    )
    .max(12)
    .optional()
    .default([]),
});

export const POST = route("MEMBER", async (req, { user }) => {
  const rl = await rateLimit(`ai-chat:${user.id}`, 30, 60_000);
  if (!rl.ok) {
    throw new HttpError(429, "Bạn gửi tin nhắn quá nhanh. Vui lòng đợi vài giây rồi thử lại.");
  }
  const body = await parseBody(req, chatSchema);
  return answerChatQuestion(body.message, body.history, user);
});
