import { parseBody, route } from "@/lib/api";
import { aiKnowledgeUpdate, deleteAiKnowledge, updateAiKnowledge } from "@/lib/services/ai-assistant";

type P = { id: string };

export const PATCH = route<P>("ADMIN", async (req, { user, params }) => {
  const data = await parseBody(req, aiKnowledgeUpdate);
  return updateAiKnowledge(params.id, data, user);
});

export const DELETE = route<P>("ADMIN", async (_req, { user, params }) => {
  await deleteAiKnowledge(params.id, user);
  return { deleted: true };
});
