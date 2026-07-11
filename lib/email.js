// Gửi email. Nếu có cấu hình SMTP (biến môi trường SMTP_HOST...) và đã cài
// nodemailer thì gửi thật; nếu không thì ghi nội dung email ra console (giả lập).
//
// Cấu hình SMTP (tuỳ chọn):
//   SMTP_HOST, SMTP_PORT (mặc định 587), SMTP_SECURE (true/false)
//   SMTP_USER, SMTP_PASS, SMTP_FROM
//   ADMIN_EMAIL — địa chỉ admin nhận thông báo (mặc định demo@example.com)

export function getAdminEmail() {
  return process.env.ADMIN_EMAIL || 'demo@example.com';
}

export async function sendMail({ to, subject, text, html }) {
  const host = process.env.SMTP_HOST;

  if (host) {
    try {
      const nodemailer = (await import('nodemailer')).default;
      const transporter = nodemailer.createTransport({
        host,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true',
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
      });
      await transporter.sendMail({
        from: process.env.SMTP_FROM || 'DevBlog <no-reply@devblog.local>',
        to,
        subject,
        text,
        html,
      });
      return { sent: true };
    } catch (e) {
      console.error('[email] Gửi thất bại, ghi log thay thế:', e.message);
    }
  }

  // Fallback: ghi log (chưa cấu hình SMTP hoặc chưa cài nodemailer)
  console.log(
    `\n===== EMAIL (giả lập — cấu hình SMTP để gửi thật) =====\n` +
      `To: ${to}\nSubject: ${subject}\n\n${text || ''}\n` +
      `======================================================\n`
  );
  return { sent: false, logged: true };
}
