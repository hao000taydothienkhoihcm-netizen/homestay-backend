// Kiem duong bao khach in/out (src/lib/bao-khach.js).
// KHONG dung database, KHONG can npm install: db gia, req/res gia.
// Chay: node scripts/thu-bao-khach.mjs
import { homNayVN, docNgay, khoaDung, docCauHinh, taoHandler } from '../src/lib/bao-khach.js';

let loi = 0;
const bao = (ok, msg) => { if (!ok) loi++; console.log(`${ok ? '  OK  ' : ' SAI  '} ${msg}`); };

const KHOA = 'k'.repeat(40);
const ENV = { BAO_KHACH_TOKEN: KHOA, BAO_KHACH_HOST_ID: '1' };

// ─── Ngay gio VN ───
bao(homNayVN(Date.parse('2026-12-13T23:30:00Z')) === '2026-12-14', '6h30 sang VN (23h30 UTC hom truoc) la ngay VN moi');
bao(homNayVN(Date.parse('2026-12-13T16:59:00Z')) === '2026-12-13', '23h59 VN van la ngay cu');
bao(docNgay('2026-12-13') === '2026-12-13', 'nhan ngay hop le');
bao(docNgay('2026-02-30') === null, 'tu choi ngay khong co that');
bao(docNgay('13/12/2026') === null, 'tu choi sai dinh dang');
bao(docNgay(['2026-12-13']) === null, 'tu choi mang (?ngay=a&ngay=b)');

// ─── Khoa ───
bao(khoaDung(KHOA, KHOA) === true, 'khoa dung');
bao(khoaDung(KHOA + 'x', KHOA) === false, 'khoa sai');
bao(khoaDung(undefined, KHOA) === false, 'thieu khoa');
bao(khoaDung('ngan', 'ngan') === false, 'khoa that qua ngan thi luon tu choi');
bao(docCauHinh({}).loi !== undefined, 'chua dat bien moi truong -> tat');
bao(docCauHinh({ BAO_KHACH_TOKEN: KHOA }).loi !== undefined, 'thieu host -> tat');
bao(docCauHinh({ BAO_KHACH_TOKEN: KHOA, BAO_KHACH_HOST_ID: 'abc' }).loi !== undefined, 'host khong phai so -> tat');

// ─── Handler voi db gia ───
const D = (s) => new Date(`${s}T00:00:00Z`);
const BOOKINGS = [
  { id: 1, hostId: 1, deletedAt: null, guest: 'An', phone: '0901', checkIn: D('2026-12-13'), checkOut: D('2026-12-15'), checkInTime: '14:00', checkOutTime: '12:00', guests: 4, status: 'CONFIRMED', notes: 'den tre', home: { name: 'Can A' }, totalAmount: 5000000, deposit: 1000000 },
  { id: 2, hostId: 1, deletedAt: null, guest: 'Binh', phone: '0902', checkIn: D('2026-12-11'), checkOut: D('2026-12-13'), checkInTime: '14:00', checkOutTime: '11:00', guests: 2, status: 'CHECKEDIN', notes: null, home: { name: 'Can B' } },
  { id: 3, hostId: 2, deletedAt: null, guest: 'HostKhac', phone: '0903', checkIn: D('2026-12-13'), checkOut: D('2026-12-14'), checkInTime: '14:00', checkOutTime: '12:00', guests: 2, status: 'CONFIRMED', notes: null, home: { name: 'Can X' } },
  { id: 4, hostId: 1, deletedAt: new Date(), guest: 'DaHuy', phone: '0904', checkIn: D('2026-12-13'), checkOut: D('2026-12-14'), checkInTime: '13:00', checkOutTime: '12:00', guests: 2, status: 'CONFIRMED', notes: null, home: { name: 'Can C' } },
  { id: 5, hostId: 1, deletedAt: null, guest: 'Chi', phone: '0905', checkIn: D('2026-12-13'), checkOut: D('2026-12-16'), checkInTime: '10:00', checkOutTime: '12:00', guests: 3, status: 'CONFIRMED', notes: null, home: { name: 'Can D' } },
];

// Mo phong dung cac dieu kien ma layDanhSach dung (hostId, deletedAt: null, khoang ngay).
const khop = (b, w) => {
  if (w.hostId !== undefined && b.hostId !== w.hostId) return false;
  if (w.deletedAt === null && b.deletedAt !== null) return false;
  for (const k of ['checkIn', 'checkOut']) {
    if (w[k] && !(b[k] >= w[k].gte && b[k] < w[k].lt)) return false;
  }
  return true;
};
const chonTruong = (b, select) => Object.fromEntries(Object.keys(select).map((k) => [k, k === 'home' ? { name: b.home.name } : b[k]]));
const cacWhere = [];
const db = { booking: { findMany: async ({ where, select }) => { cacWhere.push(where); return BOOKINGS.filter((b) => khop(b, where)).map((b) => chonTruong(b, select)); } } };

async function goi({ headers = {}, query = {}, env = ENV, now = Date.parse('2026-12-13T00:00:00Z') } = {}) {
  const h = taoHandler(db, { env, now: () => now });
  const out = { status: 200, body: null, headers: {} };
  const req = { query, get: (n) => headers[n.toLowerCase()] };
  const res = {
    set(k, v) { out.headers[k] = v; return this; },
    status(c) { out.status = c; return this; },
    json(b) { out.body = b; return this; },
  };
  await h(req, res);
  return out;
}

let r = await goi({ env: {} });
bao(r.status === 503, `chua cau hinh -> 503 (${r.status})`);

r = await goi({});
bao(r.status === 401, `khong khoa -> 401 (${r.status})`);

r = await goi({ headers: { 'x-bao-khach-token': 'sai' } });
bao(r.status === 401, `sai khoa -> 401 (${r.status})`);

r = await goi({ headers: { 'x-bao-khach-token': KHOA }, query: { ngay: '13-12-2026' } });
bao(r.status === 400, `ngay sai dang -> 400 (${r.status})`);

cacWhere.length = 0;
r = await goi({ headers: { 'x-bao-khach-token': KHOA } });
bao(r.status === 200, `khoa dung -> 200 (${r.status})`);
bao(r.headers['Cache-Control'] === 'no-store', 'khong cho cache');
bao(r.body.ngay === '2026-12-13', `mac dinh hom nay gio VN (${r.body.ngay})`);
bao(cacWhere.every((w) => w.hostId === 1 && w.deletedAt === null), 'moi truy van deu khoa host 1 va bo booking da xoa');
bao(JSON.stringify(r.body.khachIn.map((k) => k.khach)) === '["Chi","An"]', `khach in dung + xep theo gio (${r.body.khachIn.map((k) => k.khach)})`);
bao(JSON.stringify(r.body.khachOut.map((k) => k.khach)) === '["Binh"]', `khach out dung (${r.body.khachOut.map((k) => k.khach)})`);
bao(!JSON.stringify(r.body).includes('HostKhac'), 'khong lo booking host khac');
bao(!JSON.stringify(r.body).includes('DaHuy'), 'khong tra booking da xoa/huy');
bao(!JSON.stringify(r.body).includes('5000000') && !('deposit' in r.body.khachIn[1]), 'khong tra tien');
bao(r.body.khachIn[1].sdt === '0901' && r.body.khachIn[1].can === 'Can A' && r.body.khachIn[1].gio === '14:00' && r.body.khachIn[1].ghiChu === 'den tre', 'co ten, sdt, can, gio, ghi chu');
bao(r.body.khachOut[0].gio === '11:00', 'khach out lay gio tra nha');

r = await goi({ headers: { 'x-bao-khach-token': KHOA }, query: { ngay: '2026-12-15' } });
bao(r.status === 200 && r.body.soIn === 0 && r.body.soOut === 1 && r.body.khachOut[0].khach === 'An', 'chon ngay khac qua ?ngay=');

console.log(loi ? `\n${loi} phep SAI\n` : '\nTat ca dung.\n');
process.exit(loi ? 1 : 0);
