// GET /v1/bao-khach?ngay=YYYY-MM-DD
// Khách nhận / trả nhà trong ngày, cho lịch gửi tự động mỗi sáng.
// Không dùng JWT: đi bằng header X-Bao-Khach-Token. Chi tiết và lý do ở src/lib/bao-khach.js.
import rateLimit from 'express-rate-limit';
import { routerAnToan } from '../lib/router-an-toan.js';
import { prisma } from '../prisma.js';
import { taoHandler } from '../lib/bao-khach.js';

const router = routerAnToan();

// Lịch tự động chỉ gọi vài lần một ngày. Giới hạn chặt để không ai dò khoá được.
router.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Gọi quá nhiều lần, thử lại sau 15 phút' },
}));

router.get('/', taoHandler(prisma));

export default router;
