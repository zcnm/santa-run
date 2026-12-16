import { Redis } from "@upstash/redis";

// Reads KV_REST_API_URL/TOKEN (set by Vercel's Upstash integration) or UPSTASH_REDIS_REST_URL/TOKEN.
// No auto-deserialization: otherwise a player named "123" or "true" would come back as a number/boolean.
const redis = Redis.fromEnv({ automaticDeserialization: false });
const KEY = "santa-run:leaderboard"; // sorted set: member = player name, score = their best

// shortcut: the client reports its own score, so anyone can POST a fake one; fine for a casual game.
export async function POST(request) {
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 20) : "";
  const score = body?.score;
  if (!name || !Number.isInteger(score) || score < 0 || score > 1_000_000) {
    return Response.json({ error: "Invalid name or score" }, { status: 400 });
  }
  try {
    // One atomic transaction; GT only raises a player's stored best, never lowers it.
    const [, rank, best, total, top] = await redis
      .multi()
      .zadd(KEY, { gt: true }, { score, member: name })
      .zrevrank(KEY, name)
      .zscore(KEY, name)
      .zcard(KEY)
      .zrange(KEY, 0, 9, { rev: true, withScores: true })
      .exec();
    const pairs = [];
    for (let i = 0; i < top.length; i += 2) pairs.push({ name: String(top[i]), score: Number(top[i + 1]) });
    return Response.json({ rank: Number(rank) + 1, total: Number(total), best: Number(best), top: pairs });
  } catch (e) {
    console.error("Saving score failed", e);
    return Response.json({ error: "Could not save score" }, { status: 500 });
  }
}
