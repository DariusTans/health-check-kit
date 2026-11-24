'use server';
import { supabase } from '@/src/integrations/supabase/client';
export async function addNote(text: string) {
  await supabase.from('notes').insert({ text });
}
