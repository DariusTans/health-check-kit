import { supabase } from '@/src/integrations/supabase/client';
export default async function Notes() {
  const { data } = await supabase.from('notes').select('*');
  return <ul>{data?.map((n) => <li key={n.id}>{n.text}</li>)}</ul>;
}
