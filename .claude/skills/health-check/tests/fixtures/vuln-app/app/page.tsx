'use client';
import { useEffect, useState } from 'react';
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.NEXT_PUBLIC_OPENAI_API_KEY, dangerouslyAllowBrowser: true });

export default function Home({ data }) {
  const [text, setText] = useState('');
  useEffect(() => {
    openai.chat.completions.create({ model: 'gpt-4o', messages: [{ role: 'user', content: text }] });
  });
  return <div dangerouslySetInnerHTML={{ __html: data.html }} />;
}
