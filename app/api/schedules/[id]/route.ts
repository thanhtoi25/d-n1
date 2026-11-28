import { route } from "@/lib/api";
import { deleteScheduleItem } from "@/lib/services/ai-assistant";

type P = { id: string };

export const DELETE = route<P>("ADMIN", async (_req, { user, params }) => {
  await deleteScheduleItem(params.id, user);
  return { deleted: true };
});
