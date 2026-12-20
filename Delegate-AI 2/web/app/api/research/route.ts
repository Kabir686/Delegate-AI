import { z } from "zod";
import { checkResearch } from "@/lib/agents";
import { handle, long, short, TOPIC } from "@/lib/api";

export const maxDuration = 60;

const schema = z.object({
  paper: long("Position paper"),
  country: short("Your country"),
  committee: short("Committee"),
  topic: short("Topic", TOPIC),
});

export async function POST(req: Request) {
  return handle(req, schema, (b) =>
    checkResearch({ country: b.country, committee: b.committee, topic: b.topic }, b.paper));
}
