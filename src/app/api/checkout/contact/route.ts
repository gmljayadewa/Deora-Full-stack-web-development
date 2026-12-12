import { handleContactSubmission } from "@/lib/contact-submission";

export async function POST(request: Request) {
  return handleContactSubmission(request);
}
