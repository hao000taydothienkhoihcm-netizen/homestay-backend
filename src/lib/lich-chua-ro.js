// Ngày "CHƯA CÓ LỊCH" của căn đọc lịch từ Google Sheet.
//
// VÌ SAO CÓ FILE NÀY (chủ nhà chốt 13/12/2026, cách 1 · "gọi chủ nhà")
// Trước đây ngày nào không đọc được từ bảng thì chợ coi là TRỐNG: tháng chủ nhà chưa mở
// tab (bảng Sabi Home mới có tới tháng 2/2027 — tháng 3, tháng 4 hiện trống trơn), ngày
// nằm ngoài 3 tháng mà bộ đồng bộ đọc, phần bảng bị dòng trống cắt ngang, ô tô màu theme
// của Google hay màu xám đậm. Sales thấy "trống" là chốt — trúng ngày chủ nhà chưa nhận.
//
// Nay những ngày đó là "chưa có lịch, gọi chủ nhà":
//   · Trong khoảng đã đọc: ghi một dòng LichKhoa nguồn SHEET, ghiChu bắt đầu bằng
//     "Sheet: chưa" — dùng lại bảng sẵn có, KHÔNG đổi cấu trúc database.
//   · Ngoài khoảng đã đọc (sau lichDongBoLuc + SO_THANG_DOC tháng, hoặc chưa đồng bộ lần
//     nào): suy ra lúc đọc, không ghi dòng nào.
// Màn chợ cũ chỉ biết "ban" / khác "ban" (= trống). Nên ngày chưa có lịch vẫn trả
// trangThai "ban" (màn cũ hiện BẬN — an toàn) và thêm cờ chuaRo để màn mới hiện
// "Chưa có lịch, gọi chủ nhà".
//
// File này không import gì (không exceljs, không prisma) để kiểm được bằng node thuần.

/** Bộ đồng bộ đọc tháng này + (SO_THANG_DOC - 1) tháng tới. */
export const SO_THANG_DOC = 3;

export const GHI_CHU = {
  ban: 'Sheet: đã bán',
  giu: 'Sheet: giữ chờ cọc',
  khoa: 'Sheet: chủ nhà khoá',
  chuaCoLich: 'Sheet: chưa có lịch',   // tháng chưa có tab / ngoài phần đọc được
  chuaRoMau: 'Sheet: chưa rõ màu',     // ô tô màu đọc không ra (theme, xám đậm)
};
const TIEN_TO_CHUA_RO = 'Sheet: chưa';

export const LOI_NHAN = 'Chưa có lịch, gọi chủ nhà';

const ymd = (d) => new Date(d).toISOString().slice(0, 10);

/** Cộng n tháng vào ngày 'YYYY-MM-DD', đúng như bộ đồng bộ tính hạn đọc. */
export function congThang(s, n) {
  const d = new Date(s + 'T00:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + n);
  return ymd(d);
}

/** Dòng LichKhoa này là "chưa có lịch" (không phải bận thật). */
export function laKhoaChuaRo(k) {
  return !!k && k.nguon === 'SHEET' && typeof k.ghiChu === 'string' && k.ghiChu.startsWith(TIEN_TO_CHUA_RO);
}

/**
 * Ngày đầu tiên KHÔNG còn được bộ đồng bộ đọc ('YYYY-MM-DD'), từ ngày đó trở đi là chưa có lịch.
 *   · Không phải căn đọc Sheet -> null (không áp luật này).
 *   · Đọc Sheet mà chưa đồng bộ lần nào -> '0000-01-01' (mọi ngày đều chưa có lịch).
 */
export function hetHanDoc(home) {
  if (!home || home.lichNguon !== 'SHEET') return null;
  if (!home.lichDongBoLuc) return '0000-01-01';
  return congThang(ymd(home.lichDongBoLuc), SO_THANG_DOC);
}

/** Một ngày của căn có phải "chưa có lịch" vì nằm ngoài phần đã đọc không. */
export function ngoaiPhanDaDoc(home, ngay) {
  const het = hetHanDoc(home);
  return het != null && ngay >= het;
}

/**
 * Bộ đồng bộ: từ kết quả đọc bảng, tính các đêm cần khoá trong [tu, den).
 *   docDuoc: Map 'YYYY-MM-DD' -> trangThai ('trong' | 'ban' | 'giu' | 'khoa' | 'chuaRo')
 *            chỉ gồm các ngày THẬT SỰ đọc được ô trong bảng.
 * Trả Map ngay -> ghiChu. Ngày không có trong docDuoc = chưa có lịch.
 */
export function keHoachKhoa(docDuoc, tu, den) {
  const ra = new Map();
  for (let d = tu; d < den; d = congThang1Ngay(d)) {
    const tt = docDuoc.get(d);
    if (tt === undefined) ra.set(d, GHI_CHU.chuaCoLich);
    else if (tt === 'chuaRo') ra.set(d, GHI_CHU.chuaRoMau);
    else if (tt === 'giu') ra.set(d, GHI_CHU.giu);
    else if (tt === 'khoa') ra.set(d, GHI_CHU.khoa);
    else if (tt !== 'trong') ra.set(d, GHI_CHU.ban);
  }
  return ra;
}
function congThang1Ngay(s) {
  const d = new Date(s + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return ymd(d);
}

/**
 * So kế hoạch với các dòng SHEET đang có -> việc cần làm.
 *   cu: [{ id, ngay: 'YYYY-MM-DD', ghiChu }]  (chỉ dòng nguồn SHEET)
 * Trả { them: [{ngay, ghiChu}], sua: [{id, ghiChu}], xoa: [id] }.
 * Dòng MANUAL không bao giờ nằm trong `cu`, nên không bao giờ bị đụng.
 */
export function soSanhKhoa(keHoach, cu) {
  const dangCo = new Map(cu.map((x) => [x.ngay, x]));
  const them = [], sua = [], xoa = [];
  for (const [ngay, ghiChu] of keHoach) {
    const x = dangCo.get(ngay);
    if (!x) them.push({ ngay, ghiChu });
    else if (x.ghiChu !== ghiChu) sua.push({ id: x.id, ghiChu });
  }
  for (const x of cu) if (!keHoach.has(x.ngay)) xoa.push(x.id);
  return { them, sua, xoa };
}
