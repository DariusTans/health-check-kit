import { supabase } from '@/lib/supabase';
export default async function Notes() {
  const { data } = await supabase.from('notes').select('*').range(0, 49);
  return <ul>{data?.map((n) => <li key={n.id}>{n.text}</li>)}</ul>;
}
