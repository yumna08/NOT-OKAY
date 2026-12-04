import { apiOk } from "@/lib/validation/api-response";
import { getAiStatus } from "@/services/ai.service";

export async function GET() {
  return apiOk(getAiStatus());
}
