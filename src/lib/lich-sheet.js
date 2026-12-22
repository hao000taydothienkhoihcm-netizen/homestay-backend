// Đọc lịch trống/bận từ bảng Google Sheet của chủ nhà.
//
// VÌ SAO PHẢI TẢI .XLSX CHỨ KHÔNG PHẢI CSV
// Chủ nhà ở Đà Lạt không gõ chữ "đã đặt" vào ô — họ **tô màu ô**. Bản CSV không mang
// theo màu, tải CSV về là thấy cả tháng trống trơn. Bản .xlsx thì giữ nguyên màu nền.
// Đây là điểm khiến mọi cách đọc "cho nhanh" đều sai, nên chép lại đây cho rõ.
//
// HÌNH DẠNG BẢNG THẬT (khảo sát bảng của 22 chủ nhà, 09/2026)
//   · Một BẢNG TÍNH = một chủ nhà · một TAB = một tháng ("Tháng 92026", "THÁNG 1.2026", "92026"…)
//   · Kiểu A — mỗi căn một khối 5 cột lặp ngang:
//         Thứ | Ngày/Tháng | Giá thu về | Saler | Ghi chú ‖ Thứ | Ngày/Tháng | …
//   · Kiểu B — một cột ngày dùng chung, mỗi căn một cột giá:
//         Thứ | Ngày | Căn 1 | Căn 2 | Căn 3 | …
//   · Trạng thái nằm ở MÀU NỀN ô giá:
//         trắng / không tô → trống
//         vàng             → tạm giữ chờ cọc   (chú giải in ngay trong bảng)
//         cam              → tạm khoá (chụp ảnh, cải tạo)
//         màu khác (đỏ…)   → đã bán
//     Chữ trong ô ("IN", tên khách…) chỉ là ghi chú của chủ nhà, KHÔNG dùng để suy trạng thái.
//
// NGUYÊN TẮC: đọc không chắc thì báo "không đọc được", TUYỆT ĐỐI không coi là trống.
// Sales tin "còn trống" rồi chốt trúng ngày bận là mất khách thật.
import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';

export const TRANG_THAI = {
  trong: 'Còn trống',
  ban: 'Đã bán',
  giu: 'Đang giữ chờ cọc',
  khoa: 'Chủ nhà khoá',
  chuaRo: 'Chưa rõ, gọi chủ nhà',
};

/** Ô có tô nhưng là màu theo "theme" của Google — exceljs không đưa mã ARGB. */
export const MAU_THEME = 'THEME';

/**
 * Đổi màu nền ô thành trạng thái.
 *
 * KHÔNG CÓ LUẬT MÀU CHUNG. Hai bảng thật đang dùng NGƯỢC NHAU:
 *   · CAMI (Lê Vy):    xanh lá = đã nhận cọc · vàng = đợi cọc
 *   · Nhà của Bé:      vàng = đã có khách    · xanh lá = tạm giữ
 * Đoán theo sắc màu là sẽ dán nhãn sai cho một trong hai bảng. Nên:
 *   · Bảng nào đã khai luật (du-lieu/luat-mau.json) thì theo đúng luật đó.
 *   · Bảng chưa khai thì chỉ kết luận điều CHẮC CHẮN ĐÚNG ở mọi bảng đã gặp:
 *       trắng / không tô = còn trống · CÓ TÔ MÀU = không trống.
 * Nhãn "đã bán hay đang giữ" có thể chưa chuẩn, nhưng câu trả lời sales cần —
 * "đêm đó còn nhận được không" — thì không bao giờ sai về phía nguy hiểm.
 */
//
// ĐỌC KHÔNG RA THÌ KHÔNG ĐƯỢC NÓI "TRỐNG" (sửa 13/12/2026, chủ nhà chốt "gọi chủ nhà"):
//   · Ô tô màu theme của Google (không có mã ARGB) trước bị coi là chưa tô -> trống. Nay
//     là 'chuaRo': có tô thật, chỉ là không đọc ra màu gì.
//   · Màu xám trước bị coi là chưa tô bất kể đậm nhạt. Nay chỉ xám RẤT nhạt (mọi kênh
//     >= 230: EFEFEF, F3F3F3 — kiểu tô nền dòng cho dễ nhìn) mới coi là chưa tô; xám
//     đậm hơn (D9D9D9, B7B7B7…) là 'chuaRo' — có chủ nhà dùng xám để gạch ngày.
//   Ngày 'chuaRo' lên chợ thành "Chưa có lịch, gọi chủ nhà", không bao giờ thành trống.
export function phanLoaiMau(argb, luat) {
  if (argb === MAU_THEME) return 'chuaRo';
  if (!argb || typeof argb !== 'string') return 'trong';
  const s = (argb.length === 8 ? argb.slice(2) : argb).toUpperCase();
  const r = parseInt(s.slice(0, 2), 16);
  const g = parseInt(s.slice(2, 4), 16);
  const b = parseInt(s.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return 'chuaRo';
  if (r > 240 && g > 240 && b > 240) return 'trong';               // trắng
  if (luat && luat[s]) return luat[s];                             // bảng đã khai luật thắng
  if (Math.max(r, g, b) - Math.min(r, g, b) < 24) {                // xám
    return Math.min(r, g, b) >= 230 ? 'trong' : 'chuaRo';
  }
  return 'ban';                                                    // có tô = không trống
}

export function mauNen(o) {
  const f = o && o.fill;
  if (!f || f.type !== 'pattern' || f.pattern !== 'solid') return null;
  const c = f.fgColor || {};
  if (c.argb) return c.argb;
  // Có tô (solid) nhưng màu theo "theme" / bảng màu đánh số: không có ARGB.
  // Trước đây coi là chưa tô -> trống. Sai về phía nguy hiểm, nên nay báo "chưa rõ".
  // Trừ hai trường hợp thực chất là nền trắng: màu hệ thống (indexed 64/65) và theme 0
  // không pha (theme 0 = "Nền 1", trắng) — đọc nhầm hai thứ này là cả bảng thành "chưa rõ".
  if (c.indexed === 64 || c.indexed === 65) return null;
  if (c.theme === 0 && !c.tint) return null;
  if (c.theme != null || c.indexed != null) return MAU_THEME;
  return null;
}

// Ô trong exceljs có nhiều hình dạng: chuỗi, số, chữ nhiều định dạng (richText),
// ô có link (text + hyperlink), ô công thức (result). Gom về một chỗ — nếu không
// thì tên căn ra "[object Object]" (đã dính đúng lỗi này khi đọc bảng thật).
export function chuoiO(v) {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (Array.isArray(v.richText)) return v.richText.map((x) => x.text || '').join('');
  if (typeof v.text === 'string') return v.text;
  if (v.result != null) return chuoiO(v.result);
  if (typeof v.hyperlink === 'string') return v.hyperlink;
  return '';
}

const CHUAN = (v) => chuoiO(v).replace(/\s+/g, ' ').trim().toLowerCase();
const ymd = (d) => new Date(Date.UTC(d.y, d.m - 1, d.d)).toISOString().slice(0, 10);

/** Nhiều bảng dựng ngày và giá bằng CÔNG THỨC ("=B5+1"). Phải bóc `result` ra trước. */
export function loiO(v) {
  return v && typeof v === 'object' && !(v instanceof Date) && 'result' in v ? v.result : v;
}
/** Số trong ô, kể cả ô công thức. */
export function soO(v) {
  const x = loiO(v);
  return typeof x === 'number' ? x : null;
}

/** Bóc ngày từ ô: Date thật, ô công thức trả Date, chuỗi "01/09/2026" hoặc "2026-09-01". */
function docNgay(v) {
  const x = loiO(v);
  if (x instanceof Date && !Number.isNaN(x.getTime())) {
    return { d: x.getUTCDate(), m: x.getUTCMonth() + 1, y: x.getUTCFullYear() };
  }
  const s = chuoiO(x).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return { d: +iso[3], m: +iso[2], y: +iso[1] };
  const k = s.match(/^(\d{1,2})[/\-.](\d{1,2})(?:[/\-.](\d{2,4}))?\s*$/);
  if (!k) return null;
  return { d: +k[1], m: +k[2], y: k[3] ? (+k[3] < 100 ? 2000 + +k[3] : +k[3]) : null };
}

// `namRo` = tên tab có ghi rõ năm. Tab chỉ ghi "THÁNG 9" là tháng 9 của năm nào đó —
// thường là năm cũ, vì bảng nào cũng bắt đầu không ghi năm rồi mới thêm năm vào sau.
// Đừng lấy tab không ghi năm để nói "lịch tháng này": rất dễ đọc nhầm sang năm ngoái.
export function thangCuaTab(ten, namMacDinh = new Date().getUTCFullYear()) {
  const s = CHUAN(ten).replace(/tháng|thang/g, ' ').replace(/[^\d]+/g, ' ').trim();
  const so = s.split(/\s+/).filter(Boolean).map(Number);
  if (!so.length) return null;
  if (so.length === 1) {
    const n = so[0];
    if (n >= 1 && n <= 12) return { m: n, y: namMacDinh, namRo: false };
    const t = String(n);                       // "92026" · "122026"
    if (t.length === 5) return { m: +t.slice(0, 1), y: +t.slice(1), namRo: true };
    if (t.length === 6) return { m: +t.slice(0, 2), y: +t.slice(2), namRo: true };
    return null;
  }
  const [a, b] = so;
  if (a >= 1 && a <= 12 && b > 1900) return { m: a, y: b, namRo: true };
  return null;
}

/** Chọn tab đúng tháng/năm cần. Ưu tiên tab GHI RÕ NĂM. */
export function chonTab(wb, m, y) {
  const hop = wb.worksheets.map((w) => ({ w, t: thangCuaTab(w.name, y) })).filter((x) => x.t);
  const roNam = hop.find((x) => x.t.namRo && x.t.m === m && x.t.y === y);
  if (roNam) return roNam;
  // Chỉ chấp nhận tab không ghi năm khi trong bảng KHÔNG có tab nào ghi rõ năm đó.
  const coNamKhac = hop.some((x) => x.t.namRo && x.t.y === y);
  if (coNamKhac) return null;
  return hop.find((x) => !x.t.namRo && x.t.m === m) || null;
}

const NHAN_BO = /saler|sale|ghi ch|note/i;
const NHAN_GIA = /giá|gia thu|^gia$/i;
const KHONG_PHAI_TEN = /địa chỉ|cơ cấu|tiện ích|link|group|thứ|a\/c saler|giá|ghi ch|saler|lưu ý|thời gian|liên hệ|đt|sđt/i;

/**
 * Đọc một tab, trả về các khối căn: { ten, cot, ngay: [...] }.
 * Cách nhận cả hai kiểu bảng mà không đoán mò: tìm CỘT NGÀY trước (cột nào có nhiều
 * ô đọc ra ngày), rồi các cột bên phải nó tới cột ngày kế tiếp chính là các cột căn.
 * Không nhận ra được thì trả mảng rỗng — nơi gọi phải báo "chưa đọc được".
 */
export function docTab(sheet, tenTab, luatMau) {
  const moc = thangCuaTab(tenTab);
  const COT = Math.min(sheet.columnCount || 40, 120);
  const HANG = Math.min(sheet.rowCount || 60, 400);

  // ── 1. Cột nào là cột ngày ──
  // Hai kiểu cột ngày gặp thật:
  //   'ngay'   — ô chứa ngày đầy đủ (01/09/2026, hoặc công thức =B5+1)
  //   'songay' — ô chỉ ghi SỐ NGÀY trong tháng: 1, 2, 3… Tháng/năm lấy từ tên tab.
  // Cột "số ngày" dễ nhầm với cột số khách / số phòng, nên bắt buộc phải TĂNG DẦN
  // liên tiếp ít nhất 6 lần thì mới nhận.
  const soNgayCuaO = (v) => {
    const n = soO(v);
    if (n != null) return Number.isInteger(n) && n >= 1 && n <= 31 ? n : null;
    const s = chuoiO(v).trim();
    return /^\d{1,2}$/.test(s) && +s >= 1 && +s <= 31 ? +s : null;
  };

  const cotNgay = [];
  for (let c = 1; c <= COT; c++) {
    let demNgay = 0, dauNgay = 0, demSo = 0, dauSo = 0, truoc = 0, tang = 0;
    for (let r = 1; r <= HANG; r++) {
      const v = sheet.getRow(r).getCell(c).value;
      if (docNgay(v)) { demNgay++; if (!dauNgay) dauNgay = r; continue; }
      const n = soNgayCuaO(v);
      if (n != null) {
        demSo++; if (!dauSo) dauSo = r;
        if (n === truoc + 1) tang++;
        truoc = n;
      }
    }
    if (demNgay >= 8) cotNgay.push({ c, hangDau: dauNgay, kieu: 'ngay' });
    else if (moc && demSo >= 8 && tang >= 6) cotNgay.push({ c, hangDau: dauSo, kieu: 'songay' });
  }
  if (!cotNgay.length) return [];

  const khoi = [];
  for (let i = 0; i < cotNgay.length; i++) {
    const d = cotNgay[i];
    // Cột ngày cuối cùng thì quét tới hết bảng: kiểu "một cột ngày dùng chung" có thể
    // có hơn chục căn xếp sau nó. Cột thừa sẽ bị loại ở bước kiểm "có gì không".
    const het = i + 1 < cotNgay.length ? Math.min(cotNgay[i + 1].c - 1, COT) : COT;
    const hangTieuDe = Math.max(1, d.hangDau - 1);

    const ungVien = (cot) => {
      const ra = [];
      for (let r = 1; r < d.hangDau; r++) {
        const v = chuoiO(sheet.getRow(r).getCell(cot).value)
          .replace(/\s*[-–]\s*lịch booking.*$/i, '').replace(/\s+/g, ' ').trim();
        if (v && v.length >= 2 && v.length < 80 && !KHONG_PHAI_TEN.test(v) && !docNgay(v)) ra.push(v);
      }
      return ra;
    };

    // BIỂN HIỆU: nhiều bảng có một dòng tiêu đề gộp ngang cả chục cột ("LA VILLA DALAT…").
    // Lấy đại dòng đầu tiên là mọi căn đều mang chung một tên, rồi bước gộp trùng tên
    // xoá sạch chỉ còn một căn — đúng lỗi đã dính: bảng 10 căn chỉ đọc ra 1.
    // Nên: chuỗi nào xuất hiện ở từ 3 cột trở lên trong cùng khoảng thì đó là biển hiệu, bỏ.
    const demChuoi = new Map();
    for (let c = d.c + 1; c <= het; c++) {
      for (const v of new Set(ungVien(c))) demChuoi.set(v, (demChuoi.get(v) || 0) + 1);
    }
    const laBienHieu = (v) => (het - d.c) >= 3 && (demChuoi.get(v) || 0) >= 3;
    const timTen = (cot) => ungVien(cot).find((v) => !laBienHieu(v)) || '';

    for (let c = d.c + 1; c <= het; c++) {
      const tieuDe = chuoiO(sheet.getRow(hangTieuDe).getCell(c).value).trim();
      const laGia = NHAN_GIA.test(tieuDe);
      if (tieuDe && NHAN_BO.test(tieuDe) && !laGia) continue;   // cột Saler / Ghi chú

      let ten = timTen(c);
      if (!ten && laGia) ten = timTen(d.c) || timTen(d.c - 1);  // kiểu A: tên lệch trái
      if (!ten && !laGia) continue;                             // cột trống

      const ngay = [];
      for (let r = d.hangDau; r <= HANG; r++) {
        const hang = sheet.getRow(r);
        const oNgay = hang.getCell(d.c).value;
        let n = null;
        if (d.kieu === 'songay') {
          const x = soNgayCuaO(oNgay);
          if (x != null) n = { d: x, m: moc.m, y: moc.y };
        } else {
          n = docNgay(oNgay);
        }
        if (!n) { if (ngay.length) break; continue; }
        if (n.d < 1 || n.d > 31) continue;
        // Năm/tháng gõ sai trong ô rất hay gặp ("01/09/0206"). Tên tab đáng tin hơn.
        const m = moc ? moc.m : n.m;
        const y = moc ? moc.y : (n.y || new Date().getUTCFullYear());
        const o = hang.getCell(c);
        const mau = mauNen(o);
        const so = soO(o.value);
        const chu = chuoiO(o.value).trim();
        ngay.push({
          ngay: ymd({ d: n.d, m, y }),
          trangThai: phanLoaiMau(mau, luatMau),
          mau: mau || null,
          gia: so,
          saler: laGia ? (chuoiO(hang.getCell(c + 1).value).trim() || null) : null,
          ghiChu: (laGia ? chuoiO(hang.getCell(c + 2).value).trim() : (so == null ? chu : '')) || null,
        });
      }
      // Cột phải có GIÁ hoặc có MÀU mới tính là lịch của một căn.
      // Chỉ có chữ thì đó là cột ghi chú, hoặc là ô tên của căn kế bên tràn sang —
      // nhận nhầm sẽ đẻ ra một căn ma "trống cả tháng" nằm cạnh căn thật.
      const coGi = ngay.some((x) => x.gia != null || x.trangThai !== 'trong');
      if (ngay.length && (laGia || coGi)) {
        khoi.push({ ten: ten || '(không rõ tên)', cot: c, cotNgay: d.c, ngay });
      }
    }
  }

  // Hai khối trùng tên (ô tên bị gộp ngang) — giữ khối nhiều thông tin hơn.
  const diem = (k) => k.ngay.filter((n) => n.gia != null).length + k.ngay.filter((n) => n.trangThai !== 'trong').length;
  const tot = new Map();
  for (const k of khoi) {
    const key = k.ten.toLowerCase().replace(/\s+/g, '');
    if (!tot.has(key) || diem(k) > diem(tot.get(key))) tot.set(key, k);
  }
  return khoi.filter((k) => tot.get(k.ten.toLowerCase().replace(/\s+/g, '')) === k);
}

/** Tải bảng tính công khai về dạng .xlsx rồi đọc. */
export async function taiVaDoc(spreadsheetId, hetHan = 75000) {
  const tep = duongDanDem(spreadsheetId);
  if (tep) {
    try {
      const st = fs.statSync(tep);
      if (Date.now() - st.mtimeMs < PHUT_DEM * 60000) {
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(fs.readFileSync(tep));
        return wb;
      }
    } catch { /* chưa có bản đệm -> tải như thường */ }
  }
  // Tải cùng một bảng chục lần trong vài phút thì Google chặn bớt (429 / 5xx). Bị chặn
  // KHÔNG có nghĩa bảng hỏng — nghỉ một lát là đọc lại được. Nên thử lại có lùi giờ,
  // thay vì báo hỏng rồi bỏ luôn căn đó như trước.
  const LUI = [0, 20000, 45000, 90000];
  let loiCuoi = null;
  for (let lan = 0; lan < LUI.length; lan++) {
    if (LUI[lan]) await new Promise((r) => setTimeout(r, LUI[lan]));
    const bo = new AbortController();
    const h = setTimeout(() => bo.abort(), hetHan);
    try {
      const r = await fetch(`https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=xlsx`, {
        redirect: 'follow', signal: bo.signal,
      });
      if (r.status === 401 || r.status === 403) {
        throw new Error('Bảng chưa mở chia sẻ "bất kỳ ai có link đều xem được"');   // không thử lại, chờ mấy cũng vậy
      }
      if (r.status === 429 || r.status >= 500) {
        loiCuoi = new Error(`Google đang chặn bớt (${r.status}) — đã thử lại ${lan + 1} lần`);
        continue;
      }
      if (!r.ok) throw new Error(`Google trả về ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      if (tep) { try { fs.mkdirSync(path.dirname(tep), { recursive: true }); fs.writeFileSync(tep, buf); } catch { /* đệm hỏng thì kệ */ } }
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(buf);
      return wb;
    } catch (e) {
      if (/chưa mở chia sẻ/.test(e.message)) throw e;
      loiCuoi = e;
    } finally {
      clearTimeout(h);
    }
  }
  throw loiCuoi || new Error('Không tải được bảng');
}

// ───── Bộ nhớ đệm bảng tính ─────
// Bật bằng SHEET_DEM=<số phút>. Dùng cho mấy việc phải đọc đi đọc lại cùng một bảng
// (dò lỗi, đối chiếu giá). Đồng bộ hằng ngày KHÔNG bật — lịch phải là bản mới nhất.
const PHUT_DEM = Number(process.env.SHEET_DEM || 0);
function duongDanDem(id) {
  if (!(PHUT_DEM > 0) || !/^[\w-]{20,}$/.test(String(id))) return null;
  return path.join(process.env.SHEET_DEM_THU_MUC || '_dem-sheet', `${id}.xlsx`);
}

/** Lấy id bảng tính từ một đường link bất kỳ. */
export function idBangTinh(url) {
  return (String(url || '').match(/\/d\/([\w-]{20,})/) || [, null])[1];
}

/**
 * Đọc lịch của MỘT căn: tải bảng, chọn tab theo tháng, tìm khối khớp tên căn.
 * `tenCan` khớp lỏng (bỏ dấu, bỏ khoảng trắng) vì tên trong bảng và tên trong app
 * gần như không bao giờ trùng từng ký tự.
 */
const bo_dau = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/đ/gi, 'd').replace(/[^a-z0-9]/gi, '').toLowerCase();

export function chonKhoi(khoi, tenCan) {
  if (!khoi.length) return null;
  if (!tenCan) return khoi.length === 1 ? khoi[0] : null;
  const t = bo_dau(tenCan);
  return khoi.find((k) => bo_dau(k.ten) === t)
    || khoi.find((k) => bo_dau(k.ten).includes(t) || t.includes(bo_dau(k.ten)))
    || null;
}

// ═══════════════ LUẬT KÊ GIÁ NẰM NGAY TRONG BẢNG CỦA CHỦ NHÀ ═══════════════
// Rất nhiều bảng lịch có một dòng băng-rôn vàng ghi thẳng luật cho sales, kiểu:
//   "A/c Saler vui lòng nâng không quá 500.000/đêm ngày thường, tối đa 1.000.000/đêm Lễ Tết"
//   "CHÊNH TỐI ĐA 1TR/ĐÊM"
// Đây là CHỮ CỦA CHÍNH CHỦ NHÀ, đáng tin hơn con số chép lại qua tay bên tổng hợp.
// Trước đây docTab() coi dòng này là "biển hiệu" rồi vứt đi — vứt luôn cả luật kê.

/** "1.600.000" · "1tr" · "1tr5" · "500k" · "2 triệu" -> số. Trả null nếu không phải tiền. */
export function soTien(s) {
  const t = String(s || '').trim().toLowerCase().replace(/\s+/g, '');
  let m = t.match(/^(\d{1,3}(?:[.,]\d{3})+)/);
  if (m) { const n = +m[1].replace(/[.,]/g, ''); return n >= 1000 ? n : null; }
  m = t.match(/^(\d+)(?:[.,](\d+))?(tr|triệu|trieu)(\d)?/);
  if (m) {
    let n = +m[1] * 1e6;
    if (m[2]) n += Math.round(+('0.' + m[2]) * 1e6);
    if (m[4]) n += +m[4] * 1e5;                       // "1tr5" = 1.500.000
    return n;
  }
  m = t.match(/^(\d+)(k|nghìn|nghin|ngàn|ngan)/);
  if (m) return +m[1] * 1000;
  m = t.match(/^(\d{4,})$/);                          // "500000" viết liền
  if (m) return +m[1];
  return null;
}

// CỐ Ý KHÔNG có "ke" trần và "max": "Phòng Karaoke + 1tr/đêm" từng bị đọc thành luật kê
// 1 triệu, còn "Giá tiêu chuẩn 6 khách Tối đa 7" thì nuốt luôn con số ở tận cuối dòng.
// Chữ chặn phải có DẤU và phải đứng NGAY TRƯỚC con số thì mới là luật kê thật.
const TU_CHAN = /(không\s*quá|khong\s*qua|tối\s*đa|toi\s*da|chênh|chenh|kê|nâng\s*giá|nâng|cộng\s*thêm|cong\s*them)/i;
const TU_LE = /(lễ|le\b|tết|tet\b|holiday)/i;
// Chen vào giữa chữ chặn và con số thì đó là phụ thu người/phòng, không phải luật kê.
const TU_BO = /(khách|khach|người|nguoi|phòng|phong|phụ\s*thu|phu\s*thu|giường|giuong|wc|tuổi|tuoi)/i;

/**
 * Bóc luật kê từ một dòng chữ. Trả { thuong, le, nguyenVan } — chỗ nào không ghi thì null.
 * Cách đọc: tìm mọi con số tiền trong câu, rồi nhìn chữ QUANH nó xem có nhắc "lễ / tết"
 * không. Có thì đó là mức kê ngày lễ, không thì là mức ngày thường.
 * Cố ý KHÔNG cố hiểu cả câu — bảng của mỗi chủ nhà viết một kiểu, bám vào con số và
 * hai chữ "lễ/tết" là thứ duy nhất ổn định giữa các bảng.
 */
export function docLuatKe(dong) {
  const t = String(dong || '').replace(/\s+/g, ' ').trim();
  if (!t || t.length > 300 || !TU_CHAN.test(t)) return null;

  // TÁCH THÀNH TỪNG VẾ rồi mới đọc. Đo khoảng cách tới chữ "lễ" thì đọc NGƯỢC hai kiểu
  // viết dưới đây, cả hai đều có thật trong bảng của chủ nhà:
  //   "…nâng không quá 500.000/đêm ngày thường, tối đa 1.000.000/đêm Lễ Tết"  (lễ đứng SAU)
  //   "Ngày thường chênh tối đa 700k, lễ/ Tết tối đa 1tr"                      (lễ đứng TRƯỚC)
  // Nhưng cả hai kiểu đều NGẮT VẾ ở dấu phẩy / gạch ngang, và mỗi vế đúng một luật.
  // Dấu phẩy nằm giữa hai chữ số thì không ngắt (phòng khi ai đó viết "1,000,000").
  const ve = t.split(/(?<!\d)\s*[,;·]\s*(?!\d)|\s+[-–—]\s+/).filter(Boolean);

  const reTien = /(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?\s*(?:tr|triệu|trieu)\s*\d?|\d+\s*(?:k|nghìn|nghin|ngàn|ngan))/gi;
  let thuong = null, le = null;
  for (const v of ve) {
    const laLe = TU_LE.test(v);
    let m;
    reTien.lastIndex = 0;
    while ((m = reTien.exec(v))) {
      const n = soTien(m[0]);
      // Dưới 50k không phải mức kê (thường là "5 phòng", "2 khách"); trên 2tr là gõ nhầm.
      if (n == null || n < 50000 || n > 2000000) continue;
      // Chữ chặn phải DÍNH LIỀN trước con số (14 ký tự: đủ cho "nâng không quá ",
      // "chênh tối đa ", "kê tối đa "). Đây là thứ tách được "tối đa 1.000.000/đêm"
      // (luật kê) khỏi "Tối đa 7 khách, phụ thu 100.000" (phụ thu người, không phải kê).
      const truoc = v.slice(Math.max(0, m.index - 14), m.index);
      if (!TU_CHAN.test(truoc) || TU_BO.test(truoc)) continue;
      // Trong một vế ghi khoảng "chênh 300-500k" thì lấy mức CAO NHẤT — đó là trần.
      if (laLe) le = Math.max(le ?? 0, n);
      else thuong = Math.max(thuong ?? 0, n);
    }
  }
  if (thuong == null && le == null) return null;
  return { thuong, le, nguyenVan: t.slice(0, 200) };
}


/**
 * Quét CẢ tab tìm dòng luật kê. Đọc mọi ô chữ ở 12 hàng đầu (băng-rôn luôn nằm trên đầu
 * bảng, phía trên hàng ngày đầu tiên) và trả luật đầu tiên bóc được.
 */
export function luatKeCuaTab(sheet) {
  const HANG = Math.min(sheet.rowCount || 0, 12);
  const COT = Math.min(sheet.columnCount || 0, 120);
  const daXem = new Set();
  for (let r = 1; r <= HANG; r++) {
    for (let c = 1; c <= COT; c++) {
      const v = chuoiO(sheet.getRow(r).getCell(c).value).trim();
      if (!v || v.length < 8 || daXem.has(v)) continue;
      daXem.add(v);
      const k = docLuatKe(v);
      if (k) return { ...k, o: `R${r}C${c}` };
    }
  }
  return null;
}
