import { NextRequest } from "next/server";
import { cancelLeadController } from "@/lib/controllers/lead.controller";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  return cancelLeadController(request, params.id);
}
