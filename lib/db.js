import Database from 'better-sqlite3';
import path from 'path';
import bcrypt from 'bcryptjs';

// Điểm trung bình từ mức này trở lên => bài "chất lượng cao", cần đăng nhập để xem
export const PREMIUM_THRESHOLD = 4;

let db;

export function getDb() {
  if (!db) {
    db = new Database(path.join(process.cwd(), 'blog.db'));
    db.pragma('journal_mode = WAL');
    init(db);
  }
  return db;
}

function init(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      tags TEXT DEFAULT '',
      author_id INTEGER NOT NULL REFERENCES users(id),
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS ratings (
      post_id INTEGER NOT NULL REFERENCES posts(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
      PRIMARY KEY (post_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES posts(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      content TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS comment_reactions (
      comment_id INTEGER NOT NULL REFERENCES comments(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      emoji TEXT NOT NULL,
      PRIMARY KEY (comment_id, user_id, emoji)
    );
  `);
  migrate(db);
  // Đã tắt tự tạo bài viết demo theo yêu cầu — không seed/topUp lại khi khởi động.
  // seed(db);
  // topUp(db);
}

// Thêm cột cho tính năng mới (chạy được cả với DB đã tồn tại)
function migrate(db) {
  const cols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!cols.includes('provider')) {
    db.exec("ALTER TABLE users ADD COLUMN provider TEXT DEFAULT 'local'");
  }
  if (!cols.includes('provider_id')) {
    db.exec('ALTER TABLE users ADD COLUMN provider_id TEXT');
  }
  if (!cols.includes('avatar')) {
    db.exec('ALTER TABLE users ADD COLUMN avatar TEXT');
  }
  // Vai trò: 'user' | 'admin'. Admin do biến môi trường ADMIN_EMAIL chỉ định (mặc định demo@example.com)
  if (!cols.includes('role')) {
    db.exec("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user'");
  }
  const adminEmail = process.env.ADMIN_EMAIL || 'demo@example.com';
  db.prepare("UPDATE users SET role = 'admin' WHERE email = ?").run(adminEmail);

  const commentCols = db.prepare('PRAGMA table_info(comments)').all().map((c) => c.name);
  if (!commentCols.includes('parent_id')) {
    db.exec('ALTER TABLE comments ADD COLUMN parent_id INTEGER REFERENCES comments(id)');
  }
  if (!commentCols.includes('video')) {
    db.exec('ALTER TABLE comments ADD COLUMN video TEXT');
  }
  if (!commentCols.includes('image')) {
    db.exec('ALTER TABLE comments ADD COLUMN image TEXT');
  }

  const postCols = db.prepare('PRAGMA table_info(posts)').all().map((c) => c.name);
  if (!postCols.includes('image')) {
    db.exec('ALTER TABLE posts ADD COLUMN image TEXT');
  }
  if (!postCols.includes('views')) {
    db.exec('ALTER TABLE posts ADD COLUMN views INTEGER DEFAULT 0');
  }
  if (!postCols.includes('format')) {
    db.exec("ALTER TABLE posts ADD COLUMN format TEXT DEFAULT 'text'");
  }
  // Trạng thái duyệt: 'published' (bài cũ mặc định) | 'pending' | 'rejected'
  if (!postCols.includes('status')) {
    db.exec("ALTER TABLE posts ADD COLUMN status TEXT DEFAULT 'published'");
  }
  // Phản hồi của admin sau khi duyệt/từ chối
  if (!postCols.includes('review_feedback')) {
    db.exec('ALTER TABLE posts ADD COLUMN review_feedback TEXT');
  }
}

// Tìm hoặc tạo user từ thông tin nhà cung cấp OAuth (GitHub/Google/Facebook)
export function findOrCreateOAuthUser({ provider, providerId, email, name, avatar }) {
  const db = getDb();

  const linked = db
    .prepare('SELECT id FROM users WHERE provider = ? AND provider_id = ?')
    .get(provider, providerId);
  if (linked) {
    db.prepare('UPDATE users SET name = ?, avatar = ? WHERE id = ?').run(
      name || 'Người dùng',
      avatar || null,
      linked.id
    );
    return linked.id;
  }

  if (email) {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      db.prepare(
        'UPDATE users SET provider = ?, provider_id = ?, avatar = COALESCE(?, avatar) WHERE id = ?'
      ).run(provider, providerId, avatar || null, existing.id);
      return existing.id;
    }
  }

  const finalEmail = email || `${provider}_${providerId}@oauth.local`;
  const { lastInsertRowid } = db
    .prepare(
      'INSERT INTO users (email, name, password_hash, provider, provider_id, avatar) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(finalEmail, name || 'Người dùng', '', provider, providerId, avatar || null);
  return lastInsertRowid;
}

function seed(db) {
  const count = db.prepare('SELECT COUNT(*) AS c FROM posts').get().c;
  if (count > 0) return;

  const hash = bcrypt.hashSync('123456', 10);
  const insertUser = db.prepare(
    'INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)'
  );
  const demo = insertUser.run('demo@example.com', 'Demo User', hash).lastInsertRowid;
  const alice = insertUser.run('alice@example.com', 'Alice Nguyễn', hash).lastInsertRowid;
  const bob = insertUser.run('bob@example.com', 'Bob Trần', hash).lastInsertRowid;

  const insertPost = db.prepare(
    'INSERT INTO posts (title, content, tags, author_id) VALUES (?, ?, ?, ?)'
  );

  const posts = [
    {
      title: 'Bắt đầu với JavaScript hiện đại (ES2024)',
      tags: 'javascript,frontend',
      author: alice,
      content: `JavaScript hiện đại đã thay đổi rất nhiều so với thời ES5. Bài viết này điểm qua những tính năng bạn nên dùng hằng ngày.

Đầu tiên là destructuring và spread operator - hai công cụ giúp code gọn hơn đáng kể khi làm việc với object và array. Thay vì truy cập từng thuộc tính, bạn có thể viết: const { name, age } = user.

Tiếp theo là optional chaining (?.) và nullish coalescing (??). Hai toán tử này loại bỏ hàng loạt câu if kiểm tra null/undefined.

Cuối cùng, hãy làm quen với async/await thay cho callback và .then() chuỗi dài. Code bất đồng bộ đọc như code đồng bộ, dễ debug hơn nhiều.`,
    },
    {
      title: 'React Hooks: useEffect không đáng sợ như bạn nghĩ',
      tags: 'react,javascript,frontend',
      author: alice,
      content: `useEffect là hook gây nhiều nhầm lẫn nhất trong React. Nguyên tắc quan trọng nhất: useEffect dùng để đồng bộ component với hệ thống bên ngoài, không phải để "chạy code khi state đổi".

Ba lỗi phổ biến: (1) quên dependency array dẫn đến chạy lại mỗi render, (2) đưa object/function vào dependency khiến effect chạy vô hạn, (3) dùng effect để tính toán giá trị dẫn xuất - việc này nên làm trực tiếp trong render hoặc useMemo.

Hãy nhớ cleanup function: return () => {...} để hủy subscription, clear timer khi component unmount.`,
    },
    {
      title: 'Xây REST API với Node.js và Express từ con số 0',
      tags: 'nodejs,backend,api',
      author: bob,
      content: `Express vẫn là framework phổ biến nhất để xây REST API với Node.js. Bài này hướng dẫn cấu trúc một API chuẩn.

Cấu trúc thư mục nên tách: routes (định nghĩa endpoint), controllers (xử lý request), services (business logic), models (truy cập dữ liệu). Đừng nhét tất cả vào một file app.js.

Middleware là trái tim của Express: xác thực, validate input, xử lý lỗi tập trung. Luôn có một error handler cuối cùng với 4 tham số (err, req, res, next).

Về bảo mật: dùng helmet, giới hạn rate limit, và không bao giờ trả stack trace ra production.`,
    },
    {
      title: 'SQL vs NoSQL: chọn database nào cho dự án của bạn?',
      tags: 'database,backend',
      author: bob,
      content: `Câu hỏi kinh điển của mọi dự án mới. Câu trả lời ngắn gọn: nếu không chắc, hãy chọn PostgreSQL.

SQL (PostgreSQL, MySQL) phù hợp khi dữ liệu có quan hệ rõ ràng, cần transaction, cần tính nhất quán. Đa số ứng dụng web thuộc nhóm này.

NoSQL (MongoDB, Redis, DynamoDB) tỏa sáng khi: schema thay đổi liên tục, cần scale ngang cực lớn, hoặc dữ liệu dạng key-value/document thuần túy.

Sai lầm phổ biến là chọn MongoDB vì "dễ bắt đầu" rồi tự cài đặt lại quan hệ và transaction bằng tay - tốn công hơn nhiều so với dùng SQL từ đầu.`,
    },
    {
      title: 'Git nâng cao: rebase, cherry-pick và interactive staging',
      tags: 'git,tools',
      author: alice,
      content: `Bạn đã dùng commit, push, pull thành thạo? Đây là những kỹ thuật giúp lịch sử Git sạch đẹp.

git rebase -i cho phép sửa, gộp (squash), sắp xếp lại commit trước khi đẩy lên. Quy tắc vàng: không rebase nhánh đã push chung với người khác.

git cherry-pick lấy một commit cụ thể từ nhánh khác - hữu ích khi cần hotfix.

git add -p (patch mode) cho phép stage từng đoạn thay đổi thay vì cả file, giúp commit nhỏ và tập trung.`,
    },
    {
      title: 'Docker cho lập trình viên web: từ Dockerfile đến docker-compose',
      tags: 'docker,devops,backend',
      author: bob,
      content: `Docker giải quyết vấn đề "trên máy tôi chạy được mà". Bài này tóm tắt những gì một web dev cần biết.

Dockerfile mô tả cách build image: FROM chọn base image, COPY đưa code vào, RUN cài dependencies, CMD định nghĩa lệnh khởi động. Mẹo quan trọng: COPY package.json và npm install TRƯỚC khi COPY toàn bộ code để tận dụng layer cache.

docker-compose giúp chạy nhiều service cùng lúc (app + database + redis) chỉ với một lệnh docker compose up.

Với môi trường dev, hãy mount volume để code thay đổi được phản ánh ngay không cần rebuild.`,
    },
    {
      title: 'Lộ trình học lập trình web 2026 cho người mới bắt đầu',
      tags: 'career,frontend,backend',
      author: alice,
      content: `Nhiều bạn mới hỏi nên học gì trước. Đây là lộ trình thực tế, không lan man.

Giai đoạn 1 (2-3 tháng): HTML, CSS, JavaScript căn bản. Làm 3-5 project nhỏ tĩnh.

Giai đoạn 2 (2-3 tháng): chọn MỘT framework frontend (React là an toàn nhất về cơ hội việc làm) và học sâu. Học kèm Git từ ngày đầu.

Giai đoạn 3 (2-3 tháng): backend căn bản với Node.js hoặc một ngôn ngữ khác, database SQL, xây một project full-stack hoàn chỉnh có deploy thật.

Quan trọng nhất: code mỗi ngày, đọc code người khác, và đừng học 5 thứ cùng lúc.`,
    },
  ];

  const ids = posts.map((p) => insertPost.run(p.title, p.content, p.tags, p.author).lastInsertRowid);

  const rate = db.prepare(
    'INSERT INTO ratings (post_id, user_id, stars) VALUES (?, ?, ?)'
  );
  rate.run(ids[1], demo, 5);
  rate.run(ids[1], bob, 4);
  rate.run(ids[5], demo, 5);
  rate.run(ids[5], alice, 5);
  rate.run(ids[0], bob, 3);
  rate.run(ids[2], alice, 3);
  rate.run(ids[3], demo, 4);
  rate.run(ids[3], alice, 3);
}

// Bổ sung thêm bài viết demo để đủ dữ liệu thấy phân trang (3 trang, 30 bài/trang).
// Idempotent: chỉ chèn bài có tiêu đề chưa tồn tại.
const TARGET_POSTS = 66;

function topUp(db) {
  const author =
    db.prepare("SELECT id FROM users WHERE email = 'alice@example.com'").get()?.id ||
    db.prepare('SELECT id FROM users ORDER BY id LIMIT 1').get()?.id;
  if (!author) return;

  const extras = [
    { title: 'TypeScript cho người mới: type, interface và generic', tags: 'typescript,frontend' },
    { title: 'CSS Flexbox và Grid: khi nào dùng cái nào?', tags: 'css,frontend' },
    { title: 'Hiểu về event loop trong JavaScript', tags: 'javascript' },
    { title: 'Tối ưu hiệu năng React với memo, useMemo và useCallback', tags: 'react,frontend' },
    { title: 'Viết unit test hiệu quả với Jest', tags: 'testing,javascript' },
    { title: 'GraphQL vs REST: so sánh thực tế', tags: 'api,backend' },
    { title: 'Bảo mật web: XSS, CSRF và cách phòng chống', tags: 'security,backend' },
    { title: 'Redis: caching và những use case thường gặp', tags: 'database,backend' },
    { title: 'CI/CD với GitHub Actions từ A đến Z', tags: 'devops,tools' },
    { title: 'Clean Code: đặt tên biến sao cho dễ đọc', tags: 'career' },
    { title: 'Kubernetes cơ bản cho lập trình viên', tags: 'devops,docker' },
    { title: 'Web Accessibility (a11y): làm web cho mọi người', tags: 'frontend,css' },
  ];

  const TOPICS = [
    ['JavaScript', 'javascript'],
    ['React', 'react,frontend'],
    ['Node.js', 'nodejs,backend'],
    ['TypeScript', 'typescript'],
    ['CSS', 'css,frontend'],
    ['Database', 'database,backend'],
    ['Docker', 'docker,devops'],
    ['Git', 'git,tools'],
    ['REST API', 'api,backend'],
    ['Bảo mật', 'security,backend'],
    ['Testing', 'testing'],
    ['DevOps', 'devops,tools'],
  ];
  const ANGLES = [
    'mẹo thực chiến',
    'các lỗi thường gặp',
    'thực hành tốt nhất',
    'hướng dẫn nhanh cho người mới',
    'câu hỏi phỏng vấn hay gặp',
    'tối ưu và mở rộng',
  ];
  for (const angle of ANGLES) {
    for (const [name, tags] of TOPICS) {
      extras.push({ title: `${name}: ${angle}`, tags });
    }
  }

  const exists = db.prepare('SELECT 1 FROM posts WHERE title = ?');
  const insert = db.prepare(
    "INSERT INTO posts (title, content, tags, author_id, created_at) VALUES (?, ?, ?, ?, datetime('now', ?))"
  );

  let offset = 0;
  for (const p of extras) {
    if (db.prepare('SELECT COUNT(*) AS c FROM posts').get().c >= TARGET_POSTS) break;
    if (exists.get(p.title)) continue;
    const content = `${p.title}.\n\nĐây là bài viết demo được thêm tự động để minh hoạ tính năng phân trang. Nội dung mang tính minh hoạ, bạn có thể thay thế bằng bài viết thật.\n\nChủ đề: ${p.tags.split(',').join(', ')}.`;
    offset += 1;
    insert.run(p.title, content, p.tags, author, `-${offset} hours`);
  }
}
