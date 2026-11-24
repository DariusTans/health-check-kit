import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import OpenAI from 'openai';
export function Answer({ md }) {
  return <ReactMarkdown rehypePlugins={[rehypeRaw]}>{md}</ReactMarkdown>;
}
