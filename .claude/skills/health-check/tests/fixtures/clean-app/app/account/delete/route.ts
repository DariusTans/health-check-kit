import { admin } from '@/lib/admin';
export async function POST() {
  await admin.auth.admin.deleteUser('id');
  return new Response('ok');
}
