import { streamText, stepCountIs } from 'ai';
import { openai } from '@ai-sdk/openai';
import { Ratelimit } from '@upstash/ratelimit';
import { createClient } from '@/lib/server';
const ratelimit = Ratelimit;
export async function POST(req: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response('unauthorized', { status: 401 });
  const { messages } = await req.json();
  const result = streamText({ model: openai('gpt-4o'), messages, maxOutputTokens: 500, stopWhen: stepCountIs(5) });
  return result.toTextStreamResponse();
}
