// Phân giải tên "compiler" của Wandbox theo ngôn ngữ. Lấy danh sách compiler
// một lần rồi cache trong tiến trình; chọn phiên bản mới nhất khớp tiền tố ngôn ngữ.
// Có fallback hardcode (đã kiểm chứng 2026-07-11) nếu không lấy được danh sách.

const WANDBOX_LIST = 'https://wandbox.org/api/list.json';

const PREFIX = {
  python: /^cpython-3/,
  javascript: /^nodejs-/,
  java: /^openjdk-jdk-/,
};

const FALLBACK = {
  python: 'cpython-3.14.0',
  javascript: 'nodejs-20.17.0',
  java: 'openjdk-jdk-22+36',
};

let cache = null; // { python, javascript, java }

// So sánh chuỗi phiên bản kiểu "3.14.0" / "20.17.0" / "22+36" để chọn bản mới nhất.
function compareVersion(a, b) {
  const parse = (s) => (s.match(/\d+/g) || []).map(Number);
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}

async function loadCache() {
  if (cache) return cache;
  const resolved = { ...FALLBACK };
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(WANDBOX_LIST, { signal: controller.signal });
    clearTimeout(t);
    const list = await res.json();
    for (const lang of Object.keys(PREFIX)) {
      const matches = list
        .map((c) => c.name)
        .filter((n) => PREFIX[lang].test(n));
      if (matches.length) {
        matches.sort((a, b) => compareVersion(b, a));
        resolved[lang] = matches[0];
      }
    }
    cache = resolved;
  } catch {
    // Giữ nguyên fallback nếu lỗi mạng; không cache để lần sau thử lại.
    return resolved;
  }
  return cache;
}

export async function resolveCompiler(language) {
  const map = await loadCache();
  return map[language] || FALLBACK[language] || null;
}

export const SUPPORTED_LANGUAGES = Object.keys(PREFIX);
