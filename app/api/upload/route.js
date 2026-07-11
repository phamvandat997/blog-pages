import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { saveMedia } from '@/lib/upload';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Bạn cần đăng nhập để tải tệp lên' }, { status: 401 });
  }

  const form = await req.formData();
  const file = form.get('file');
  if (!file || typeof file.arrayBuffer !== 'function' || file.size === 0) {
    return NextResponse.json({ error: 'Không có tệp' }, { status: 400 });
  }

  try {
    const media = await saveMedia(file);
    return NextResponse.json(media, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Không tải được tệp' }, { status: 400 });
  }
}
