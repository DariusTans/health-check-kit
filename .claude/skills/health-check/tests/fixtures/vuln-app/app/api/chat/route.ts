import OpenAI from 'openai';
const openai = new OpenAI();
export async function POST(req: Request) {
  const { userInput } = await req.json();
  const res = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [{ role: 'system', content: `You are a helper for ${userInput}` }],
  });
  return Response.json(res);
}
