import { parseBody, route } from "@/lib/api";
import { aiKnowledgeInput, createAiKnowledge, listAiKnowledge } from "@/lib/services/ai-assistant";

export const GET = route("CLASS_OFFICER", async () => listAiKnowledge(false));

export const POST = route("ADMIN", async (req, { user }) => {
  const data = await parseBody(req, aiKnowledgeInput);
  return createAiKnowledge(data, user);
});
