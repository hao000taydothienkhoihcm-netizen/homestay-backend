// Bài kiểm "ngày không đọc được thì KHÔNG được nói trống" (13/12/2026).
//   node scripts/thu-lich-chua-ro.mjs
// Không cần mạng, không cần database. Bảng giả dựng y hệt tab "Tháng 12/2026" của
// SABIHOME BOOKING (đọc ngày 13/12/2026): cột D số ngày, cột E giá + màu, cột G chữ "In".
import { phanLoaiMau, mauNen, docTab, MAU_THEME } from '../src/lib/lich-sheet.js';
import {
  keHoachKhoa, soSanhKhoa, hetHanDoc, ngoaiPhanDaDoc, laKhoaChuaRo, congThang, GHI_CHU,
} from '../src/lib/lich-chua-ro.js';

let tach = 0, dem = 0;
const kiem = (ten, ok, them = '') => { dem++; if (!ok) tach++; console.log(`${ok ? '✓' : '✕'} ${ten}${ok ? '' : '  ' + them}`); };
const bang = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ───── 1. Màu -> trạng thái ─────
const MAU = [
  ['FFFFFFFF', 'trong', 'trắng'],
  [null, 'trong', 'không tô'],
  ['FFFFF2CC', 'ban', 'vàng nhạt "Đã nhận cọc"'],
  ['FFF1C232', 'ban', 'vàng cam (xen kẽ để tách booking)'],
  ['FFFFD966', 'ban', 'vàng đậm 29–31/12 (ngoài chú thích)'],
  ['FFFF0000', 'ban', 'đỏ ngày 2/12'],
  ['FF00FFFF', 'ban', 'xanh ngọc "Đợi cọc" (chưa khai luật -> vẫn không trống)'],
  [MAU_THEME, 'chuaRo', 'màu theme của Google (trước: trống)'],
  ['FFD9D9D9', 'chuaRo', 'xám đậm (trước: trống)'],
  ['FFB7B7B7', 'chuaRo', 'xám đậm hơn (trước: trống)'],
  ['FFF3F3F3', 'trong', 'xám rất nhạt (tô nền dòng)'],
  ['FFEFEFEF', 'trong', 'xám rất nhạt'],
];
for (const [m, mong, ten] of MAU) {
  const ra = phanLoaiMau(m, null);
  kiem(`màu ${ten} -> ${mong}`, ra === mong, `ra ${ra}`);
}
kiem('bảng đã khai luật thắng cả màu xám', phanLoaiMau('FFD9D9D9', { D9D9D9: 'khoa' }) === 'khoa');

// ───── 2. Đọc màu nền từ ô exceljs ─────
const o = (fgColor) => ({ fill: { type: 'pattern', pattern: 'solid', fgColor } });
kiem('ô ARGB thường', mauNen(o({ argb: 'FFFFF2CC' })) === 'FFFFF2CC');
kiem('ô màu theme -> THEME', mauNen(o({ theme: 4, tint: 0.6 })) === MAU_THEME);
kiem('ô theme 0 không pha (nền trắng) -> chưa tô', mauNen(o({ theme: 0 })) === null);
kiem('ô màu hệ thống indexed 64 -> chưa tô', mauNen(o({ indexed: 64 })) === null);
kiem('ô không có fill -> chưa tô', mauNen({}) === null);

// ───── 3. Đọc bảng giả kiểu Sabi Home ─────
function bangGia(dong, ten = 'Tháng 12/2026') {
  const hang = new Map();
  const dat = (r, c, value, argb) => {
    if (!hang.has(r)) hang.set(r, new Map());
    hang.get(r).set(c, { value, fill: argb ? { type: 'pattern', pattern: 'solid', fgColor: argb === MAU_THEME ? { theme: 5 } : { argb } } : undefined });
  };
  dat(2, 5, 'SABI HOME');
  dat(11, 3, 'THỨ'); dat(11, 4, 'NGÀY'); dat(11, 5, 'Số 68 Nguyễn Chí Thanh');
  dat(13, 3, 'LƯU Ý'); dat(13, 5, 'KO NÂNG QUÁ 500K / ĐÊM');
  dong.forEach(([d, gia, mau, ghi], i) => {
    const r = 14 + i;
    if (d == null) return;                       // dòng trống giữa bảng
    dat(r, 3, 'Thứ'); dat(r, 4, d); dat(r, 5, gia, mau); if (ghi) dat(r, 7, ghi);
  });
  return {
    name: ten, columnCount: 28, rowCount: 60,
    getRow: (r) => ({ getCell: (c) => (hang.get(r) && hang.get(r).get(c)) || { value: null } }),
  };
}
// Tháng 12 thật (đọc 13/12/2026)
const T12 = [
  [1, 5e6, 'FFFFF2CC', 'in'], [2, null, 'FFFF0000'], [3, 5e6, 'FFFFF2CC', 'In (Kê nệm)'],
  [4, 5.5e6, 'FFFFF2CC'], [5, 5.5e6, 'FFFFF2CC'], [6, 5.5e6, 'FFF1C232', 'In'], [7, 5e6, 'FFF1C232'],
  [8, 5e6, 'FFFFF2CC', 'In'], [9, 5e6, 'FFFFF2CC'], [10, 5e6, null], [11, 5.5e6, 'FFF1C232', 'In'],
  [12, 5.5e6, 'FFF1C232'], [13, 5.5e6, null], [14, 5e6, 'FFF1C232', 'In'], [15, 5e6, 'FFF1C232'],
  [16, 5e6, null], [17, 5e6, 'FFFFF2CC', 'In'], [18, 5.5e6, 'FFFFF2CC'], [19, 5.5e6, 'FFFFF2CC'],
  [20, 5.5e6, 'FFF1C232'], [21, 5e6, 'FFF1C232'], [22, 5e6, 'FFFFF2CC', 'In'], [23, 5e6, 'FFFFF2CC'],
  [24, 5e6, 'FFFFF2CC'], [25, 5.5e6, 'FFF1C232', 'In'], [26, 5.5e6, 'FFF1C232'], [27, 5.5e6, 'FFFFF2CC', 'In'],
  [28, 5e6, 'FFFFF2CC'], [29, 5e6, 'FFFFD966', 'In'], [30, 5e6, 'FFFFD966'], [31, 5e6, 'FFFFD966'],
];
const khoi = docTab(bangGia(T12), 'Tháng 12/2026', null);
kiem('bảng Sabi Home đọc ra đúng một căn', khoi.length === 1, `ra ${khoi.length} khối: ${khoi.map((k) => k.ten).join(', ')}`);
const k = khoi[0] || { ngay: [] };
const trongT12 = k.ngay.filter((n) => n.trangThai === 'trong').map((n) => n.ngay.slice(8));
kiem('tháng 12 chỉ trống 10, 13, 16', bang(trongT12, ['10', '13', '16']), `ra ${trongT12}`);
kiem('đủ 31 ngày', k.ngay.length === 31, `ra ${k.ngay.length}`);

// Dòng trống giữa bảng: phần sau bị cắt -> phải thành "chưa có lịch", không phải trống
const catGiua = T12.map((x) => (x[0] === 20 ? [null] : x));
const k2 = docTab(bangGia(catGiua), 'Tháng 12/2026', null)[0] || { ngay: [] };
const docDuoc2 = new Map(k2.ngay.map((n) => [n.ngay, n.trangThai]));
const kh2 = keHoachKhoa(docDuoc2, '2026-12-13', '2027-01-01');
kiem('dòng trống giữa bảng: đêm sau đó là "chưa có lịch"',
  kh2.get('2026-12-25') === GHI_CHU.chuaCoLich && kh2.get('2026-12-16') === undefined,
  `25/12=${kh2.get('2026-12-25')} 16/12=${kh2.get('2026-12-16')}`);

// Ô màu theme ở ngày 16 (đang trắng) -> chưa rõ
const theme16 = T12.map((x) => (x[0] === 16 ? [16, 5e6, MAU_THEME] : x));
const k3 = docTab(bangGia(theme16), 'Tháng 12/2026', null)[0] || { ngay: [] };
kiem('ô màu theme -> "chưa rõ màu", không phải trống',
  keHoachKhoa(new Map(k3.ngay.map((n) => [n.ngay, n.trangThai])), '2026-12-13', '2027-01-01').get('2026-12-16') === GHI_CHU.chuaRoMau);

// ───── 4. Kế hoạch đồng bộ 13/12/2026 -> 13/03/2027 ─────
// Bảng có tab tháng 12, 1, 2. Giả sử tháng 2 chưa mở tab để thử "tháng thiếu tab".
const docDuoc = new Map(k.ngay.map((n) => [n.ngay, n.trangThai]));
for (let d = 1; d <= 31; d++) docDuoc.set(`2027-01-${String(d).padStart(2, '0')}`, d === 5 ? 'ban' : 'trong');
const tu = '2026-12-13', den = congThang(tu, 3);
kiem('đọc 3 tháng: tới 13/03/2027', den === '2027-03-13', den);
const kh = keHoachKhoa(docDuoc, tu, den);
kiem('13/12 trống (ô trắng)', !kh.has('2026-12-13'));
kiem('14/12 bận', kh.get('2026-12-14') === GHI_CHU.ban);
kiem('29–31/12 (vàng đậm) bận', ['29', '30', '31'].every((d) => kh.get(`2026-12-${d}`) === GHI_CHU.ban));
kiem('tháng 1 đọc được: 4/1 trống, 5/1 bận', !kh.has('2027-01-04') && kh.get('2027-01-05') === GHI_CHU.ban);
kiem('tháng 2 thiếu tab -> cả tháng "chưa có lịch" (trước: trống)',
  kh.get('2027-02-01') === GHI_CHU.chuaCoLich && kh.get('2027-02-28') === GHI_CHU.chuaCoLich);
kiem('quá khứ không đụng', !kh.has('2026-12-12'));
kiem('không ghi quá hạn đọc', !kh.has('2027-03-13'));

// ───── 5. So với dòng SHEET đang có (dòng MANUAL không bao giờ nằm trong danh sách này) ─────
const viec = soSanhKhoa(new Map([['2026-12-14', GHI_CHU.ban], ['2027-02-01', GHI_CHU.chuaCoLich], ['2026-12-20', GHI_CHU.ban]]), [
  { id: 1, ngay: '2026-12-14', ghiChu: GHI_CHU.ban },          // giữ nguyên
  { id: 2, ngay: '2027-02-01', ghiChu: GHI_CHU.ban },          // đổi ghi chú
  { id: 3, ngay: '2026-12-16', ghiChu: GHI_CHU.ban },          // nay trống -> xoá
]);
kiem('so sánh: thêm 20/12, sửa id 2, xoá id 3',
  bang(viec, { them: [{ ngay: '2026-12-20', ghiChu: GHI_CHU.ban }], sua: [{ id: 2, ghiChu: GHI_CHU.chuaCoLich }], xoa: [3] }), JSON.stringify(viec));

// ───── 6. Chợ: ngày ngoài phần đã đọc ─────
const canSheet = { lichNguon: 'SHEET', lichDongBoLuc: new Date('2026-12-13T01:00:00Z') };
kiem('căn đọc Sheet: 12/03/2027 còn trong phần đã đọc', !ngoaiPhanDaDoc(canSheet, '2027-03-12'));
kiem('căn đọc Sheet: 13/03/2027 trở đi là chưa có lịch', ngoaiPhanDaDoc(canSheet, '2027-03-13') && ngoaiPhanDaDoc(canSheet, '2027-04-15'));
kiem('căn đọc Sheet chưa đồng bộ lần nào: ngày nào cũng chưa có lịch', ngoaiPhanDaDoc({ lichNguon: 'SHEET' }, '2026-12-14'));
kiem('căn dùng app nội bộ: không áp luật này', !ngoaiPhanDaDoc({ lichNguon: 'APP', lichDongBoLuc: null }, '2027-04-15') && hetHanDoc({ lichNguon: 'APP' }) === null);
kiem('căn iCal: không áp luật này', !ngoaiPhanDaDoc({ lichNguon: 'ICAL' }, '2027-04-15'));
kiem('nhận ra dòng khoá "chưa có lịch"', laKhoaChuaRo({ nguon: 'SHEET', ghiChu: GHI_CHU.chuaCoLich }) && laKhoaChuaRo({ nguon: 'SHEET', ghiChu: GHI_CHU.chuaRoMau }));
kiem('dòng bận thật / khoá tay không bị nhận nhầm',
  !laKhoaChuaRo({ nguon: 'SHEET', ghiChu: GHI_CHU.ban }) && !laKhoaChuaRo({ nguon: 'MANUAL', ghiChu: 'Sheet: chưa có lịch' }) && !laKhoaChuaRo({ nguon: 'SHEET', ghiChu: null }));

console.log(`\n${dem - tach}/${dem} phép kiểm đạt${tach ? ` · ${tach} hỏng` : ''}`);
process.exit(tach ? 1 : 0);
