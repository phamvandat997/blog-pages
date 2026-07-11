// Bộ lọc HTML cơ bản cho nội dung rich text do người dùng nhập.
// Không thay thế được thư viện chuyên dụng (vd DOMPurify) nhưng loại bỏ
// những vector XSS phổ biến: thẻ script/style/iframe, thuộc tính on*, và
// các URL javascript:.
const ALLOWED_TAGS = new Set([
  'p', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'strike',
  'h1', 'h2', 'h3', 'h4', 'blockquote', 'pre', 'code',
  'ul', 'ol', 'li', 'a', 'img', 'video', 'source', 'figure', 'figcaption',
  'span', 'div',
]);

export function sanitizeHtml(html) {
  if (!html) return '';
  let out = String(html);

  // Bỏ hẳn các khối nguy hiểm kèm nội dung bên trong
  out = out.replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  out = out.replace(/<\s*(script|style|iframe|object|embed)[^>]*\/?\s*>/gi, '');

  // Bỏ thuộc tính sự kiện on*="..." và các URL javascript:
  out = out.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  out = out.replace(/(href|src)\s*=\s*("|')?\s*javascript:[^"'>]*(\2)?/gi, '$1="#"');

  // Loại các thẻ không nằm trong danh sách cho phép (giữ lại phần chữ)
  out = out.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g, (match, tag) => {
    return ALLOWED_TAGS.has(tag.toLowerCase()) ? match : '';
  });

  return out.trim();
}
