import { NextResponse } from 'next/server';
import { resolveCompiler, SUPPORTED_LANGUAGES } from '@/lib/runtimes';

export const dynamic = 'force-dynamic';

const WANDBOX_EXECUTE = 'https://wandbox.org/api/compile.json';
const MAX_CODE = 50000;

// Chuẩn hoá response của Wandbox về dạng gọn cho client.
function normalize(w) {
  return {
    stdout: w.program_output ?? w.program_message ?? '',
    compileError: w.compiler_error || '',
    exitCode: w.status != null ? Number(w.status) : null,
  };
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Yêu cầu không hợp lệ' }, { status: 400 });
  }

  const { language, code } = body || {};
  if (!SUPPORTED_LANGUAGES.includes(language)) {
    return NextResponse.json({ error: 'Ngôn ngữ không được hỗ trợ' }, { status: 400 });
  }
  if (typeof code !== 'string' || !code.trim()) {
    return NextResponse.json({ error: 'Vui lòng nhập code' }, { status: 400 });
  }
  if (code.length > MAX_CODE) {
    return NextResponse.json({ error: 'Code quá dài (tối đa 50.000 ký tự)' }, { status: 400 });
  }

  const compiler = await resolveCompiler(language);
  if (!compiler) {
    return NextResponse.json({ error: 'Không tìm được môi trường chạy cho ngôn ngữ này' }, { status: 502 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(WANDBOX_EXECUTE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ compiler, code }),
      signal: controller.signal,
    });
    if (!res.ok) {
      return NextResponse.json({ error: `Dịch vụ chạy code trả về lỗi (${res.status})` }, { status: 502 });
    }
    const data = await res.json();
    return NextResponse.json(normalize(data));
  } catch (e) {
    const msg = e.name === 'AbortError' ? 'Chạy code quá thời gian (timeout)' : 'Không kết nối được dịch vụ chạy code';
    return NextResponse.json({ error: msg }, { status: 504 });
  } finally {
    clearTimeout(timeout);
  }
}
