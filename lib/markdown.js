import { marked } from 'marked';

// Chuyển nội dung Markdown sang HTML để nạp vào trình soạn thảo.
// Dùng chế độ GFM (bảng, gạch ngang, danh sách…) và không tự xuống dòng
// từ mỗi ngắt dòng đơn (breaks: false) để giữ đúng format gốc.
export function markdownToHtml(md) {
  if (!md) return '';
  return marked.parse(String(md), { gfm: true, breaks: false }).trim();
}
