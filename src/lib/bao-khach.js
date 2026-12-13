// Danh sách khách NHẬN và TRẢ nhà trong một ngày — cho lịch gửi tự động mỗi sáng.
//
// Lịch tự động (routine) không đăng nhập được như người, nên nó đi bằng một khoá
// bí mật riêng thay vì JWT. Để khoá này lộ ra cũng thiệt hại ít nhất có thể:
//   - CHỈ ĐỌC, chỉ một ngày, chỉ những trường cần để gọi khách. Không có tiền.
//   - Chỉ MỘT host, do biến môi trường BAO_KHACH_HOST_ID quyết định — khoá không
//     tự chọn host được, nên không bao giờ đọc được dữ liệu host khác.
//   - Khoá đi trong header, không đi trong URL (URL hay nằm trong log).
//   - Chưa đặt khoá (hoặc khoá quá ngắn) thì đường này TẮT hẳn, không mở cửa trống.
//
// File này không import prisma để test được không cần database:
// route thật ở src/routes/baoKhach.js truyền prisma vào.
import crypto from 'crypto';

export const DO_DAI_KHOA_TOI_THIEU = 32;

// Hôm nay theo giờ Việt Nam (UTC+7, không có giờ mùa hè), dạng YYYY-MM-DD.
// Render chạy giờ UTC: 6h sáng VN vẫn là "hôm qua" theo UTC, nên phải cộng 7 tiếng.
export function homNayVN(now = Date.now()) {
  return new Date(now + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

// Nhận "YYYY-MM-DD" hợp lệ (ngày có thật). Sai thì trả null.
export function docNgay(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return null;
  return s;
}

// So khoá theo thời gian hằng định (băm trước để hai chuỗi luôn cùng độ dài).
export function khoaDung(guiLen, khoaThat) {
  if (typeof khoaThat !== 'string' || khoaThat.length < DO_DAI_KHOA_TOI_THIEU) return false;
  if (typeof guiLen !== 'string' || !guiLen) return false;
  const a = crypto.createHash('sha256').update(guiLen).digest();
  const b = crypto.createHash('sha256').update(khoaThat).digest();
  return crypto.timingSafeEqual(a, b);
}

// Đọc cấu hình từ môi trường. Thiếu thứ gì thì trả lý do để báo 503.
export function docCauHinh(env = process.env) {
  const khoa = env.BAO_KHACH_TOKEN;
  const hostId = Number.parseInt(env.BAO_KHACH_HOST_ID, 10);
  if (!khoa || khoa.length < DO_DAI_KHOA_TOI_THIEU) {
    return { loi: 'Chưa bật báo khách (thiếu khoá)' };
  }
  if (!Number.isInteger(hostId) || hostId <= 0) {
    return { loi: 'Chưa bật báo khách (thiếu chủ nhà)' };
  }
  return { khoa, hostId };
}

const ngayChu = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));

function gon(b, loai) {
  return {
    id: b.id,
    khach: b.guest,
    sdt: b.phone,
    can: b.home?.name ?? null,
    gio: loai === 'in' ? b.checkInTime : b.checkOutTime,
    soKhach: b.guests,
    nhan: ngayChu(b.checkIn),
    tra: ngayChu(b.checkOut),
    trangThai: b.status,
    ghiChu: b.notes || null,
  };
}

const theoGio = (a, b) => String(a.gio).localeCompare(String(b.gio)) || String(a.can).localeCompare(String(b.can));

// Truy vấn + định dạng. db là prisma (đã có bộ lọc thùng rác: booking xoá/huỷ
// nằm trong thùng rác tự bị loại, xem src/prisma.js).
export async function layDanhSach(db, hostId, ngay) {
  const tu = new Date(`${ngay}T00:00:00Z`);
  const den = new Date(tu.getTime() + 24 * 3600 * 1000);
  const chon = {
    id: true, guest: true, phone: true, checkIn: true, checkOut: true,
    checkInTime: true, checkOutTime: true, guests: true, status: true, notes: true,
    home: { select: { name: true } },
  };
  const [vao, ra] = await Promise.all([
    db.booking.findMany({ where: { hostId, deletedAt: null, checkIn: { gte: tu, lt: den } }, select: chon }),
    db.booking.findMany({ where: { hostId, deletedAt: null, checkOut: { gte: tu, lt: den } }, select: chon }),
  ]);
  const khachIn = vao.map((b) => gon(b, 'in')).sort(theoGio);
  const khachOut = ra.map((b) => gon(b, 'out')).sort(theoGio);
  return { ngay, soIn: khachIn.length, soOut: khachOut.length, khachIn, khachOut };
}

// Handler Express: GET ?ngay=YYYY-MM-DD (mặc định hôm nay giờ VN).
export function taoHandler(db, { env = process.env, now = () => Date.now() } = {}) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const cauHinh = docCauHinh(env);
    if (cauHinh.loi) return res.status(503).json({ error: cauHinh.loi });

    if (!khoaDung(req.get('x-bao-khach-token'), cauHinh.khoa)) {
      return res.status(401).json({ error: 'Sai hoặc thiếu khoá' });
    }

    const ngay = req.query?.ngay === undefined ? homNayVN(now()) : docNgay(req.query.ngay);
    if (!ngay) return res.status(400).json({ error: 'Ngày phải có dạng YYYY-MM-DD' });

    res.json(await layDanhSach(db, cauHinh.hostId, ngay));
  };
}
