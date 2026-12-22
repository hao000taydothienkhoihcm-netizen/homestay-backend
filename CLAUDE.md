# HOMESTAY MANAGER — Ghi chú dự án (đọc trước khi làm tiếp)

> File này để Claude (và người dùng) đọc là nắm lại toàn bộ dự án khi mở ở máy khác.
> Chủ dự án: **Haotran House** — quản lý homestay/cho thuê tại Việt Nam. Trả lời bằng **tiếng Việt**, ngắn gọn. Tiền tệ luôn là **VNĐ**.

---

## 1. Dự án là gì

Phần mềm quản lý homestay cho thuê theo đêm: đặt phòng, nhận/trả nhà, thu chi, phụ thu & phạt, quản lý kho (đồ tiêu thụ trong phòng), thống kê doanh thu/lợi nhuận. Gồm 3 phần dùng chung 1 database:

- **Backend API** — Node/Express (ES modules) + Prisma + PostgreSQL. Đây là repo này.
- **Web quản lý** — ĐANG CHUYỂN sang **React** (repo riêng `sabihome`, ở `D:\projects\sabihome`,
  xem `sabihome/CLAUDE.md`). Bản React chạy ở `/`; **bản cũ 1 file vẫn giữ ở `/cu`** làm dự phòng.
  `public/index.html` bây giờ là **file BUILD của React** — KHÔNG sửa tay (xem mục 6).
- **App điện thoại** — React Native (nằm ở repo/thư mục riêng, không nằm trong repo này).

---

## 2. Hạ tầng & liên kết quan trọng

| Thành phần | Giá trị |
|---|---|
| GitHub repo | https://github.com/hao000taydothienkhoihcm-netizen/homestay-backend (nhánh **main**) |
| Web chạy thật (live) | https://homestay-backend-n61g.onrender.com/index.html |
| Hosting backend | **Render Free** — service ID `srv-d970p958nd3s73bt01a0`, project `prj-d970p8t8nd3s73bt0140` |
| Database | **Neon PostgreSQL** (free tier), trên cloud — chung cho mọi máy + Render |
| Tài khoản | `admin` (ADMIN nền tảng, **không** thuộc host nào, không thấy booking) · `haotran` (HOST — chủ Sabi Home, host #1) · `nuheo` (HOST — Đậu Đậu Villa, host #3). Mật khẩu hỏi chủ dự án, không ghi ở đây. |

**Render Free ngủ sau 15 phút** → có **cron-job.org** (tài khoản của chủ dự án) gọi `/health` mỗi 5 phút
để server không ngủ, host không phải chờ ~50 giây. 750 giờ/tháng free đủ chạy 24/24. Nếu thấy app
"quay lâu" bất thường thì kiểm cái cron này trước. Kế hoạch: lên Render Starter khi ~20 host.

**Auto-deploy trên Render đang TẮT.** Muốn cập nhật web/backend thật phải deploy tay: Render Dashboard → service → **Manual Deploy** → *Deploy latest commit* (hoặc *Clear build cache & deploy* khi đổi schema).
Build của Render chạy `prisma generate` + `prisma migrate deploy` (chỉ áp migration mới, không phá dữ liệu).
`DATABASE_URL` trên Render phải có đuôi `&connect_timeout=30&pool_timeout=30` (Neon ngủ đông, Prisma mặc định chờ 5s là bỏ).
**Từ máy ở VN dùng host `-pooler`** (`ep-cool-shape-at19thbu-pooler.c-9...`): endpoint trực tiếp (không `-pooler`)
hay rớt "P1001 Can't reach database" dù DB vẫn sống — đã mất 20 phút vì cái này ngày 03/09. `.env` local đã đổi
sang pooler. Áp migration vào DB thật: `powershell -File scripts\ap-migration-that.ps1` (đánh thức Neon trước rồi
mới `migrate deploy`); kiểm: `node scripts/xem-migration.mjs`.

---

## 3. Chạy dự án trên máy mới (VD máy Sài Gòn)

```bash
# 1. Lấy code
cd /d/projects
git clone https://github.com/hao000taydothienkhoihcm-netizen/homestay-backend.git
cd homestay-backend

# 2. Tạo file .env (KHÔNG có trong git — phải tạo tay)
#    Copy nội dung dưới, riêng DATABASE_URL lấy từ Render → Environment → DATABASE_URL (chuỗi Neon)

# 3. Cài & chạy
npm install
npx prisma generate
npm start          # server chạy ở cổng 3000
```

Nội dung `.env` (các khoá cần có):
```
DATABASE_URL="<chuỗi Neon lấy từ Render, dạng postgresql://...neon.tech/...?sslmode=require>"
JWT_SECRET="<chuỗi ngẫu nhiên dài >= 32 ký tự>"
PORT=3000
NODE_ENV=development
CORS_ORIGIN="*"
```

> **Lưu ý bảo mật:** `.env` chứa mật khẩu DB, **không** commit lên git (đã bị `.gitignore` chặn). Chỉ copy tay giữa các máy.

**Git Bash trên Windows:** dùng đường dẫn gạch xuôi `/d/projects/...`, KHÔNG dùng `D:\projects\...`.

---

## 4. Cấu trúc code

```
homestay-backend/
├─ prisma/schema.prisma      # Toàn bộ mô hình dữ liệu (xem mục 5)
├─ src/
│  ├─ server.js              # Khởi động Express + SPA fallback cho React (mọi path ≠ /v1,/health → index.html)
│  ├─ prisma.js              # Prisma client
│  ├─ middleware/            # Auth JWT, phân quyền (JWT mang role + hostId)
│  ├─ services/bookingService.js
│  └─ routes/
│     ├─ auth.js             # Đăng nhập
│     ├─ homes.js            # CRUD căn nhà
│     ├─ bookings.js         # Đặt phòng, nhận/trả nhà, phụ thu
│     ├─ chargeTemplates.js  # Mẫu phụ thu & phạt + cấu hình kho
│     ├─ inventory.js        # Nhập kho + báo cáo tồn kho tháng
│     ├─ expenses.js         # Thu chi vận hành
│     ├─ stats.js            # Thống kê doanh thu/chi phí
│     ├─ users.js            # CRUD tài khoản
│     └─ sheet.js            # Nhập lịch từ Google Sheet: POST /v1/sheet/preview (bóc màu ô → trạng thái)
├─ public/                   # Web tĩnh do backend phục vụ:
│  ├─ index.html + assets/   #   ← BUILD React (từ repo sabihome). KHÔNG sửa tay.
│  ├─ cu/index.html          #   ← bản web CŨ 1 file, giữ ở /cu làm dự phòng
│  └─ _old-backup/           #   ← file rác cũ, bỏ qua
└─ render.yaml               # Cấu hình Render
```

---

## 5. Mô hình dữ liệu (Prisma) — điểm cần nhớ

- **User**: role `ADMIN` (nền tảng, `hostId=null`) / `HOST` (chủ workspace) / `MANAGER` / `STAFF` / `SALES`. Nhân viên (STAFF) bị ẩn Thống kê + Thu/Chi. Nhóm quyền: `CHU_WORKSPACE` / `QUAN_LY` / `VAN_HANH` trong `middleware/auth.js`, gương ở web `lib/quyen.ts` + mobile `utils/quyen.js` (`scripts/ra-lech-quyen.mjs` bắt lệch).
- **Host**: workspace. `active=false` = khoá cả workspace (mọi user của host không đăng nhập được). Không có xoá host.
- **HoTroLog**: mỗi lần admin vào chế độ hỗ trợ một host (adminId, hostId, lyDo, luc). Xem mục "ADMIN KHÔNG THẤY DỮ LIỆU HOST" dưới.
- **Home** (căn nhà): `price` = giá ngày thường (T2–T5), `weekendPrice` = giá cuối tuần (T6,T7,CN), `holidayPrice` = giá lễ. Đây là giá **mặc định**, dùng khi tháng đó chưa có bảng giá riêng.
- **HomeMonthlyPrice**: bảng giá theo **từng tháng của từng năm** cho mỗi căn (`price` / `weekendPrice` / `holidayPrice`, đều nullable). Ô trống → lùi về giá mặc định của căn.
- **HomeDatePrice**: giá ghi đè cho **một đêm** cụ thể. Ưu tiên cao nhất, thắng cả giá lễ.

### ⚠️ GIÁ CHỈ ĐƯỢC TÍNH Ở BACKEND
Thứ tự tra giá mỗi đêm (`services/bookingService.js` → `stayTotal`):
**1.** ghi đè từng đêm → **2.** giá lễ của tháng → giá lễ của căn → **3.** giá cuối tuần của tháng → của căn → **4.** giá thường của tháng → của căn.

Trước đây công thức được chép ở 3 nơi (backend, web, mobile) và bắt "phải khớp nhau" — chính đó là nguồn sai số. **Nay bỏ quy tắc đó.** Web và mobile KHÔNG tự tính giá nữa mà gọi:
```
GET /v1/homes/:id/price-preview?checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD
→ { total, nights, detail: [{ date, weekday, kind, price }] }
   kind = thuong | cuoi-tuan | le | ghi-de
```
Hàm `stayTotal` còn sót ở web (`BookingScreen.tsx`) và mobile (`utils/index.js`) chỉ để hiện tạm trong lúc chờ mạng — đã ghi chú cảnh báo trong code. `sabihome/src/lib/pricing.ts` đã bỏ hoang, đừng dùng lại.

API bảng giá: `GET|PUT /v1/homes/:id/prices` (theo tháng, kèm `?year=`), `POST /v1/homes/:id/prices/copy-year`, `GET|PUT /v1/homes/:id/date-prices`.
- **Booking**: 2 mức giá theo đêm, có `discount` (giảm giá), `deposit` (cọc), `paidAtCheckIn`. Trạng thái: `CONFIRMED → CHECKEDIN → CHECKOUT_TODAY → CHECKEDOUT`.
- **Charge** (phụ thu từng booking): có `phase` = `CHECKIN` (thu lúc nhận nhà) hoặc `CHECKOUT` (thu lúc trả nhà). Doanh thu phụ thu nhận nhà tính ngay khi CHECKEDIN; phụ thu trả nhà tính khi CHECKEDOUT.
- **ChargeTemplate** (mẫu phụ thu/phạt): `type` = `RULE` (phạt, không số lượng) hoặc `QUICK` (đồ tiêu thụ, có số lượng). Nếu `trackStock=true` thì theo dõi kho: `packSize`, `packLabel`, `unitLabel`, `lowStock`, `costPrice` (giá vốn để tính lợi nhuận).
- **StockEntry**: nhập kho / điều chỉnh tồn theo từng căn (`IMPORT` / `ADJUST`).
- **Expense**: chi phí vận hành theo ngày/căn/danh mục.

### ⚠️ MULTI-TENANT: THAO TÁC THEO ID PHẢI KIỂM CHỦ SỞ HỮU
Mỗi bảng đều có cột `hostId`. `hostWhere(req)` lo phần **đọc danh sách** — nhưng thao tác
**theo id** thì Prisma bắt buộc dùng khoá duy nhất (`where: { id }`), nên không nhét `hostId`
vào được. Đó từng là lỗ hổng: host B gõ đại id là sửa/xoá được bản ghi của host A.

Bốn helper trong `middleware/auth.js` — **bắt buộc dùng, đừng viết `where: { id }` trần**:

| Dùng thay cho | Helper | Trả về |
|---|---|---|
| `findUnique({ where: { id } })` | `findOwn(model, req, id, opts?)` | bản ghi, hoặc `null` |
| `update({ where: { id } })` | `updateOwn(model, req, id, data)` | số dòng đã sửa (`0` = từ chối) |
| `delete({ where: { id } })` | `deleteOwn(model, req, id)` | số dòng đã xoá (`0` = từ chối) |
| id nhận **từ body** (VD `homeId`) | `ownsRecord(model, req, id)` | `true` / `false` |

Cả bốn đều đi qua `hostWhere()` → `{ hostId: hostHieuLuc(req) ?? -1 }`.
Không tìm thấy và không phải của mình đều trả **404 giống hệt nhau** (`notFound(res, '...')`) —
cố tình không phân biệt, để không lộ ra là id đó có tồn tại.

### ⚠️ ADMIN KHÔNG THẤY DỮ LIỆU HOST — chỉ thấy khi "hỗ trợ" (từ 03/09/2026)
Trước đây ADMIN là super-role không bị lọc, và tài khoản admin lại gắn `hostId=1` (Sabi Home)
→ Sabi và Đậu Đậu Villa trộn vào một màn, rất rối; và host sẽ không dùng app nếu biết admin
thấy booking/sao kê của họ. **Nay:**
- ADMIN nền tảng có `hostId = null`. `hostHieuLuc(req)`: với ADMIN trả `req.hoTroHostId`
  (null nếu không hỗ trợ), với vai khác trả `user.hostId`. Ngoài hỗ trợ, admin đếm được **0**
  dòng ở mọi bảng (`hostId: -1`); `ownHostId(req)` ném 400 nếu admin cố thêm dữ liệu.
- **Sabi Home là một host bình thường** (host #1, chủ = `haotran` vai HOST). Tài khoản `admin`
  chỉ để mở/khoá host, quản tài khoản. Muốn xem booking Sabi thì đăng nhập `haotran`.
- **Chế độ hỗ trợ**: `POST /hosts/:id/ho-tro {lyDo}` → ghi `HoTroLog` (host đọc được ở
  `GET /users/nhat-ky-ho-tro`, admin xem ở `GET /hosts/:id/ho-tro-log`) rồi trả JWT
  `{loai:'ho-tro', adminId, hostId}` sống **2h**. Client gửi header `X-Ho-Tro`;
  `authMiddleware` gán `req.hoTroHostId`. Trong hỗ trợ, admin = đúng chủ host đó.
- Ngoại lệ duy nhất: **tài khoản**. `hostWhereTaiKhoan(req)` cho admin ngoài hỗ trợ thấy
  mọi user (để mở khoá, reset mật khẩu). Không dùng helper này cho bảng khác.
- Web: `lib/api.ts` giữ token hỗ trợ trong `sessionStorage`, `state/auth.tsx` có
  `hoTro / vaoHoTro / thoatHoTro`; AppShell chỉ hiện Chủ nhà + Tài khoản khi admin ngoài hỗ trợ,
  banner đỏ khi đang hỗ trợ. Nút "🛠 Hỗ trợ" ở màn Chủ nhà.
- Tách tài khoản (chạy một lần, đã chạy trên production khi deploy bản này):
  `node scripts/tach-sabi-khoi-admin.mjs [--ghi-that]`. Kiểm: `scripts/thu-che-do-ho-tro.ps1`.

### 🗑 Booking xoá là XOÁ MỀM (thùng rác 30 ngày)
`Booking.deletedAt / deletedById`. `src/prisma.js` xuất `prisma` đã `$extends`: mọi
findMany/findFirst/count/aggregate/groupBy/updateMany/deleteMany trên `booking` tự thêm
`deletedAt: null` **trừ khi where đã nói rõ `deletedAt`**. `prismaGoc` là client thô, chỉ dùng
cho sao lưu/phục hồi. `DELETE /bookings/:id` chỉ đặt `deletedAt`; `GET /bookings/thung-rac`
liệt kê (và tiện tay xoá thật những dòng quá 30 ngày); `POST /bookings/:id/khoi-phuc` kiểm
trùng lịch lại rồi mới trả về. Query qua quan hệ (`where: { booking: {...} }`) **không** được
extension lọc — phải tự thêm `deletedAt: null` (đã làm ở `inventory.js`).

### 🔒 GĐ3 nền (03/09/2026): schema chợ + LỊCH KHOÁ TAY
Migration `20260903140000_gd3_nen_cho_va_lich_khoa` — toàn bộ ADD COLUMN nullable/có default +
CREATE TABLE, không đụng dữ liệu cũ:
- `Host.plan` (FREE/PER_BOOKING/FLAT, mặc định FREE) · `Host.internalAppEnabled` (true) ·
  `Host.internalAppNote` ("GIFT_FOUNDING", "TRIAL:2026-12-31"). **Chưa có code nào đọc 2 cột này** —
  để sẵn cho lúc bật thu phí; khoá app nội bộ theo cờ này làm ở GĐ3 sau.
- `Booking.source` (INTERNAL/MARKETPLACE) — đếm phí "10k/booking qua chợ" sau này.
- `Home.*` mở rộng theo mockup `marketplace-final.html` màn addhome: `choTrangThai` (NHAP/CHO_DUYET/
  DANG_BAN/AN), salesTitle, ward, landmark, bedrooms/-Single/-Double, minGuests, roomNotes[],
  amenities[], parking*, child*, albumUrl, coverImages[], salesInfo, rules, caretakerPhone,
  `coCheHoaHong` (PHAN_TRAM = A, GIA_SAN = B) + listPrice/commissionPct/floorPrice/markupMin/markupMax.
  Cột `street` vẫn còn trong DB nhưng **BỎ KHÔNG DÙNG** (trùng chức năng với `Home.address`) —
  đừng đọc/ghi nó nữa; địa chỉ chính xác chỉ có một chỗ là `address`.
  Form ghi: web **Căn nhà → ✏️ Sửa / 🛒 Bán trên chợ** — CHUNG một modal `CanNhaModal.tsx` 2 tab,
  một nút Lưu ghi cả hai. **Ranh giới 2 tab KHÔNG phải "nội bộ vs chợ" mà là "sự thật về căn" vs
  "chuyện bán hàng"**:
  · Tab 1 "Thông tin căn" = CHỈ thứ app nội bộ cần chạy booking: biểu tượng, tên, **sức chứa**
    (tính phụ thu quá người), địa chỉ, **phường**, 3 mức giá host nhận, **số phòng ngủ
    (tổng/đơn/đôi)**, mô tả nội bộ. Ghi qua CẢ HAI API (cơ bản → `PATCH /homes/:id`;
    phường + phòng ngủ → `PATCH /homes/:id/cho`, vì cột nằm chung bảng Home).
  · Tab 2 "Bán trên chợ" = mọi thứ còn lại, đều là chuyện BÁN → `PATCH /homes/:id/cho`:
    tiêu đề bán, **điểm mốc, nhận từ … khách (minGuests), chi tiết từng phòng, tiện ích,
    đậu xe, chính sách trẻ em, ảnh + link album**, cơ chế hoa hồng + giá, bài chào khách,
    quy định, **SĐT/Zalo đón khách**, nút gửi duyệt. Đầu tab hiện lại thông tin căn dạng chỉ đọc
    + báo đỏ những thứ còn thiếu để gửi chợ, báo nâu những thứ "nên có" (không chặn).
  **KHÔNG mồi tiêu đề bán từ tên căn** — host hay đặt tên căn trùng tên thương hiệu ("SabiHome"),
  mồi vào ra tiêu đề rác. Chỉ mồi `floorPrice ← price`.
  Căn MỚI (`POST /homes`) chỉ tạo phần cơ bản, xong modal tự `PATCH .../cho` nếu đã chọn
  phường / số phòng.
  (`guiDuyet:true` → CHO_DUYET khi đủ **8 thứ**: tiêu đề bán · địa chỉ · phường · số phòng ngủ ·
  ảnh (albumUrl HOẶC ≥1 coverImages) · bài giới thiệu · SĐT/Zalo (≥8 chữ số) · cơ chế hoa hồng
  + giá tương ứng. Tiện ích/đậu xe/trẻ em/chi tiết phòng/điểm mốc chỉ NHẮC, không chặn.
  `an:true|false` ẩn/hiện khi đã DANG_BAN. Đã lên chợ thì **tên + địa chỉ khoá ở `PATCH /homes/:id`
  (báo 400)** và **phường khoá ở `PATCH /homes/:id/cho` (bỏ qua im lặng)** — danh tính chống trùng.)
  `GET /homes/phuong` = danh sách phường Đà Lạt
  (route phải đứng TRƯỚC `/:id`). Admin duyệt ở **Chủ nhà → "🛒 Chợ — duyệt căn"**: `GET /hosts/can/cho-duyet`
  (kèm `nghiTrung`: cùng phường + tên gần giống hoặc **cùng `address`**), `GET /hosts/can/tong-quan`,
  `POST /hosts/can/:id/duyet {quyetDinh: DUYET|TU_CHOI|GO}`. Admin đọc được thông tin đăng chợ mà không cần
  hỗ trợ — vì host chủ động công khai để bán; route chỉ trả cột chợ, không kèm booking. Kiểm:
  `scripts/thu-dang-cho.ps1` (25 kiểm). Ảnh bìa hiện là dán link URL, chưa có upload.
  Chạy bộ kiểm: `powershell -File scripts/chay-thu-nen.ps1` (tự bật backend cổng 3100 trỏ NHÁNH Neon
  thu-phuc-hoi, đánh thức DB, chạy `thu-lich-khoa.ps1` + `thu-dang-cho.ps1`, log ra `ket-qua-thu.log`).
  Nhánh thử hiện tại: **`thu-phuc-hoi` = `ep-hidden-scene-atguv0j6-pooler`** (tạo 04/09/2026).
  ⚠ Khi tạo nhánh Neon phải đặt **Auto-delete = Never** — mặc định là "After 1 day", nhánh cũ
  `ep-dry-sunset-atgn22q1` đã tự bốc hơi vì để mặc định. Host phải có `-pooler` (từ VN không
  vào được endpoint trực tiếp). Đổi nhánh thì sửa chuỗi trong `scripts/chay-thu-nhanh.ps1`.
  Kiểm nhanh một chuỗi DB có sống không: `set THU_URL=... && node scripts/thu-ket-noi-db.mjs`.
### 🛒 GĐ3 tầng 2 (04/09/2026): CHỢ CĂN cho vai SALES
`src/routes/cho.js` mount ở `/v1/cho`. **ĐÂY LÀ NGOẠI LỆ THỨ HAI CỦA `hostWhere()`**
(sau `hostWhereTaiKhoan` cho bảng User): chợ CỐ Ý không lọc `hostId` vì sales là tài khoản
cấp nền tảng, phải thấy căn của mọi host. An toàn nằm ở 3 lớp — sửa route này thì giữ đủ cả 3:
1. Chỉ căn `choTrangThai = DANG_BAN` + `active` (host tự gửi, Sabi duyệt rồi mới lên).
2. `CHON_CHO` là **danh sách trắng cứng** — không `include`, không trải nguyên bản ghi.
   Thêm cột mới vào `Home` cũng không tự lọt ra chợ.
3. KHÔNG BAO GIỜ trả: `address`, `caretakerPhone`, `rules`, `name`, `desc`, `price`,
   `floorPrice`/`listPrice` thô, tên/SĐT host, và tên khách trong lịch.
   Mấy thứ đó chỉ lộ SAU KHI host duyệt giữ chỗ (GĐ4).

Route: `GET /cho?ward&khach&q&tu&den` (lọc ngày = chỉ giữ căn trống TRỌN khoảng, một đêm bận
là loại; `khach` lọc cả `maxGuests >=` lẫn `minGuests <=`) · `GET /cho/phuong` (chỉ phường
đang có hàng) · `GET /cho/:id` · `GET /cho/:id/lich?tu&den` (chỉ `trong`/`ban`, không nguồn,
không guest). Vai được vào: `SALES` + `ADMIN` (admin để kiểm chợ đang hiện gì) — **HOST bị 403**.
`giaChoSales()` đổi cấu hình hoa hồng thành thứ sales cần: A → `{giaBan, hoaHongToiDa, phanTram}`,
B → `{giaSan, keTu, keDen, giaBanGoiY, hoaHongToiDa}`. Cố ý không bày sẵn "giá host nhận".

Web: `sabihome/src/screens/ChoScreen.tsx`, nav `🛒 Chợ căn` (`laSales(r) || laAdmin(r)`).
`AppShell` có `NAV_SALES = {'/cho'}` — sales chỉ thấy đúng màn này, vì `hostId` null nên mọi
màn nghiệp vụ khác sẽ rỗng, mở ra thấy trắng là tưởng app hỏng. Màn có: lọc, lưới thẻ, modal
chi tiết (ảnh, tiện ích, lịch trống/bận, khối tính tiền dùng `lib/commission.ts` có ô **cắt phí**,
nút Copy bài chào khách). Bài chào KHÔNG kèm địa chỉ chính xác / SĐT quản gia.
Kiểm: `scripts/thu-cho-sales.ps1` (24 kiểm, có bài "không lộ cột riêng").

- **`LichKhoa`**: 1 dòng = 1 ĐÊM bị khoá của 1 căn (`@@unique homeId+ngay`), `nguon` MANUAL/SHEET/ICAL.
  **Quy tắc bắt buộc:** đồng bộ SHEET/ICAL chỉ được thêm/xoá dòng cùng nguồn, KHÔNG đụng dòng MANUAL
  (khoá tay thắng sheet). Ngày trống trên chợ = không booking VÀ không LichKhoa.

API (`routes/homes.js`, cuối file):
- `GET /homes/:id/lich-khoa?tu&den` — chỉ các ngày khoá. `GET /homes/:id/lich?tu&den` — từng ngày
  trống/booking/khoa (nguồn sự thật cho lịch; màn chợ sau này đọc từ đây).
- `PUT /homes/:id/lich-khoa {khoa:[], mo:[], ghiChu?}` (QUAN_LY): khoá = thêm MANUAL (bỏ qua ngày đã
  có booking → `boQuaViCoBooking`); mở = chỉ xoá MANUAL (ngày do SHEET/ICAL → `khongMoDuoc`).
  Transaction có `timeout: 30000` vì Neon ở US.
- `bookingService.checkLichKhoaConflict()` chạy ở POST/PATCH booking và khôi phục thùng rác → 409
  "Ngày dd/mm/yyyy đã bị khoá (khoá tay: lý do)". Đêm checkOut không tính.
- Web: màn **Khoá lịch** (`/khoa-lich`, `KhoaLichScreen.tsx`, QUAN_LY): chạm ngày → Lưu một lần.
  Mobile chưa có (việc sau). Kiểm: `scripts/thu-lich-khoa.ps1` (chạy trên nhánh Neon, ~3 phút vì latency).

Ba quy tắc kèm theo:
1. **Kiểm quyền sở hữu TRƯỚC khi trả lỗi có kèm dữ liệu.** VD `POST /bookings` phải xác nhận
   căn nhà là của mình rồi mới kiểm trùng lịch — vì lỗi 409 trùng lịch có kèm **tên khách và tiền cọc**.
2. **Handler đọc `existing` bằng `findOwn` ngay đầu thì cả handler được bảo vệ theo** —
   `update({ where: { id } })` phía sau đã an toàn vì id đã được chứng minh là của mình.
3. **Chỉ ADMIN được cấp vai trò ADMIN** (`canAssignRole` trong `users.js`). Thiếu chốt này thì
   ngày HOST được vào trang tài khoản, họ tự nâng mình lên super-role là thấy toàn bộ 100 host.

Kiểm lại bất cứ lúc nào (script **chỉ đọc**, không ghi gì vào DB thật):
```
node scripts/kiem-tra-cach-ly.mjs        # đếm theo hostWhere, mô phỏng xoá/sửa của host lạ
$env:SMOKE_PASS='...'; powershell -File scripts/smoke-http.ps1   # 40 test qua HTTP
```

### Bản sửa gần nhất — "Mức 2: liên kết phụ thu–kho bằng templateId"
Vấn đề: khi xoá 1 mẫu phụ thu (đồ trong kho), báo cáo kho bị mất phần đã bán của mặt hàng đó (vì trước đây khớp theo **tên**).
Cách sửa: thêm khoá ngoại **`Charge.templateId → ChargeTemplate.id`** với `onDelete: SetNull`.
- Xoá mẫu → chỉ gỡ liên kết (set null), **không** xoá lịch sử phụ thu.
- Báo cáo kho khớp theo **ID** trước, rồi mới tới tên → mặt hàng đã "ngừng bán" nhưng còn lịch sử bán/nhập vẫn hiện (VD 16 "ly mỳ ly" bán trong tháng 7), có nhãn đỏ **"ngừng bán"** trên web.
File liên quan: `prisma/schema.prisma` (model Charge), `src/routes/bookings.js` (gán templateId khi tạo/sửa/checkout), `src/routes/inventory.js` (báo cáo gồm mặt hàng ngừng-bán-còn-lịch-sử), `public/index.html` (nhãn "ngừng bán"). Đã commit & deploy xong.

### Đang làm dở (tính tới 16/08/2026)
- **Chuyển web sang React** (repo `sabihome`): 13 màn đã xong, chạy song song `/` (React) + `/cu` (cũ),
  đã push + deploy. Việc tiếp: ổn định React, đối chiếu từng màn với `/cu`. Chi tiết ở `sabihome/CLAUDE.md`.
- **Nhập lịch Google Sheet (#152, BẮT BUỘC):** backend `POST /v1/sheet/preview` ĐÃ XONG (host dán link
  Sheet công khai → bóc màu ô → trả legend + lịch, chỉ lấy ngày từ hôm nay). Còn thiếu **UI React**.
  Đang chờ chủ nhà đưa **link Sheet thật** để map màu.
- **Lộ trình marketplace multi-tenant** (đọc skill `homestay-manager-full`): đã bắt đầu ở backend —
  thêm `hostId` (commit c004137) + tài khoản Sales/Host/Admin, duyệt PENDING→ACTIVE (commit 46dc5fb).
  JWT đã mang `role` + `hostId`. Các bước sau: chợ host đăng căn → giữ chỗ → duyệt → chốt booking.

---

### 🔀 CHỢ CHẠY THÀNH SERVICE RIÊNG (06/09/2026)

Trước đây chợ và app nội bộ chung **một tiến trình**: deploy chợ là khởi động lại app nội bộ,
và một bug ở chợ làm sập cả app đang giữ dữ liệu thật của 100 host. Đã tách.

**Cùng repo, cùng Neon, hai điểm khởi động:**

| | App nội bộ | Chợ căn |
|---|---|---|
| Chạy | `node src/server.js` | `node src/cho.js` |
| Route | tất cả | chỉ `/v1/auth/login` + `/v1/cho/*` |
| Nối DB bằng | `DATABASE_URL` (chủ sở hữu) | `DATABASE_URL_CHO` (**role chỉ SELECT**) |
| Cổng khi chạy máy | 3000 | 3200 |

**Ba hàng rào, từ ngoài vào trong:**
1. Tiến trình riêng — chợ chết không kéo app nội bộ.
2. `server-cho.js` chỉ mount route chợ; `/v1/bookings`, `/v1/expenses`… trả **404** ở đây.
3. **Role Postgres chỉ-đọc** — hàng rào thật, không phụ thuộc code đúng hay sai.
   Tạo role: chạy `scripts/sql/cho-chi-doc.sql` trong Neon SQL Editor.

⚠️ **`src/cho.js` mới là điểm khởi động, KHÔNG chạy thẳng `server-cho.js`.** Trong ESM mọi
`import` chạy trước phần thân module, nên đặt `SABI_SERVICE=cho` bên trong `server-cho.js`
là quá muộn — `prisma.js` đã kịp tạo client bằng chuỗi của app nội bộ. `cho.js` đặt biến
xong mới `await import()`. `prisma.js` **ném lỗi lúc khởi động** nếu `SABI_SERVICE=cho`
mà thiếu `DATABASE_URL_CHO` — cố ý không lặng lẽ quay về `DATABASE_URL`.

Giai đoạn 1 chợ **chỉ đọc**, cả tầng app (chặn mọi method ghi) lẫn tầng DB. Muốn ghi
(giữ chỗ, báo cọc) thì cấp quyền trên **đúng bảng của chợ**, không bao giờ trên `Booking`.
Lý do và lộ trình nối 3 giai đoạn: `tach-cho-chay-rieng.html` ở thư mục cha.

**Tạo service thứ hai trên Render:** New → Web Service → cùng repo →
Build `npm install && npx prisma generate` (KHÔNG chạy `migrate deploy` — app nội bộ lo việc đó) →
Start `npm run start:cho` → Environment: `DATABASE_URL_CHO`, `JWT_SECRET` (giống app nội bộ để
token dùng chung được), `NODE_ENV=production`. Nhớ thêm cron-job.org ping `/health` như service kia.

## 6. Quy trình deploy (mỗi lần sửa)

**Backend/code:**
```bash
cd /d/projects/homestay-backend
git add .
git commit -m "mô tả thay đổi"
git push
```
Rồi vào Render → Manual Deploy → *Deploy latest commit* (đổi schema thì *Clear build cache & deploy*).

**Web (React) — dùng MỘT LỆNH, đừng làm tay:**
```bash
cd /d/projects/homestay-backend
npm run deploy:web        # build sabihome + chép vào public/ + ghi build-info.json
git add public && git commit -m "..." && git push
```
Rồi Render → Manual Deploy. Xong mở `https://<domain>/build-info.json` để đối chiếu:
`web_commit_ngan` phải khớp commit hiện tại của `sabihome`.

⚠️ **Render deploy từ repo NÀY, không phải từ `sabihome`.** Push `sabihome` không làm
Render đổi gì. Bước chép `dist/` → `public/` từng bị quên (01/09/2026): deploy "thành công"
nhưng web vẫn chạy bản cũ, không có lỗi nào báo. Script `deploy:web` sinh ra để bịt đúng
chỗ đó, và `build-info.json` để luôn trả lời được "web thật đang chạy code nào".

KHÔNG sửa trực tiếp `public/index.html` (là file build, sẽ bị đè).
Bản cũ ở `public/cu/index.html` — phao dự phòng, script không đụng tới. Đừng gitignore
cả thư mục `public/`, sẽ mất phao này.

---

## 6b. Việc phải làm khi bước vào GĐ3 (marketplace)

Hai món nợ kiến trúc dưới đây **làm cùng lúc, ngay đầu GĐ3**, trước khi thêm bảng
`Customer` / `RatePlan` / `Listing`. Làm sau sẽ đắt hơn nhiều.

**1. Gộp `sabihome` thành thư mục `web/` trong repo này (monorepo).**
Đây vốn là kiến trúc đã vạch trong `mockup/KE-HOACH-REACT.md`, lúc làm bị tách ra.
Lợi: hết bước chép, không còn file build trong git, một commit sửa được cả API lẫn web,
rollback một phát về cả hai. Cần khi mỗi tính năng marketplace đều đụng cả hai bên.

Năm chỗ dễ vỡ, đã rà 01/09/2026:
- `render.yaml` đang đặt `NODE_ENV=production` → `npm install` **bỏ qua devDependencies**,
  mà `vite`/`typescript` của web nằm đúng ở đó → build Render sẽ hỏng. Phải dùng
  `npm ci --include=dev` cho bước build web. (Lỗi này đã từng xảy ra trên máy local.)
- **Đừng gitignore cả `public/`** — sẽ mất `public/cu` (283 KB, phao dự phòng) và
  `public/_old-backup`. Chỉ ignore `public/index.html` + `public/assets/`.
- Chép tay thì mất lịch sử git của web → dùng `git subtree` để giữ.
- Repo `sabihome` cũ phải archive trên GitHub, kèm README trỏ sang chỗ mới, không thì
  có ngày commit nhầm vào đó.
- Build lâu thêm ~2 phút. Chấp nhận được.
- Đường lùi: giữ nguyên `sabihome`, không xoá gì cho tới khi Render build xanh.
- App mobile **không** import code từ `sabihome` (đã kiểm) → gộp repo không ảnh hưởng.

**2. ✅ ĐÃ LÀM (03/09/2026): bỏ `prisma db push`, chuyển sang `prisma migrate deploy`.**
Baseline `prisma/migrations/0_init` (commit 09167bd) + migration
`20260903094122_ho_tro_log_va_booking_xoa_mem`. `render.yaml` build:
`npm install && npx prisma generate && npx prisma migrate deploy && node prisma/seed-prod.js`.
Lưu ý: `render.yaml` chỉ áp cho service tạo bằng Blueprint — nếu service tạo tay thì phải
sửa Build Command trong dashboard Render cho khớp. Quy trình đổi schema xem §7.
(`seed-prod.js` chạy kèm thì AN TOÀN — thấy có user là bỏ qua ngay, không xoá gì.)

---

## 7. ⚠️ Cấm làm (vì DB dùng chung dữ liệu thật)

KHÔNG chạy các lệnh sau trên bất kỳ máy nào — chúng **xoá sạch dữ liệu thật** trên Neon:
- `npx prisma db push --force-reset` / `npx prisma db push` (đã chuyển sang migrate, xem dưới)
- `npx prisma migrate reset` / `npx prisma migrate dev` trỏ vào production
- `node prisma/seed.js` (seed đè dữ liệu)
- `node scripts/phuc-hoi.mjs ... --ghi-that` khi `DATABASE_URL` là production mà chưa sao lưu mới
- (`db:reset` / `db:clean` đã gỡ khỏi package.json — đừng thêm lại)

An toàn: `npm start`, `npm run dev`, `npx prisma studio` (chỉ xem), `npx prisma generate`,
`npx prisma migrate deploy`, `node scripts/sao-luu.mjs`, `node scripts/kiem-tra-cach-ly.mjs` (chỉ đọc).

**Đổi schema đi qua migration** (từ 03/09/2026, baseline `0_init`):
1. Sửa `prisma/schema.prisma`.
2. Trỏ `DATABASE_URL` sang **nhánh Neon** (tạo nhánh từ production, xem §8) rồi
   `npx prisma migrate dev --name ten_thay_doi` → sinh file trong `prisma/migrations/`.
3. Xem lại SQL sinh ra (chỉ ADD COLUMN nullable / CREATE TABLE là an toàn; DROP/ALTER TYPE
   phải cân nhắc), sao lưu production, rồi `npx prisma migrate deploy` với DATABASE_URL production.
4. Render Build Command đã có `npx prisma migrate deploy` nên deploy xong là DB khớp code.

## 8. Sao lưu dữ liệu

Neon Free chỉ giữ lịch sử khôi phục **6 tiếng**. Phát hiện mất dữ liệu sau một ngày
là hết đường lùi. Đây là bản sao duy nhất của toàn bộ booking / thu chi / kho của các host.

Máy này **không có `pg_dump`**, và bắt cài PostgreSQL chỉ để sao lưu thì lần sau đổi
máy lại vướng. Nên sao lưu bằng Node — chỗ nào chạy được app là chạy được nó.

```
node scripts/sao-luu.mjs
```

- Ghi ra `../_sao-luu/sabi-YYYYMMDD-HHMM.json.gz` (ngoài repo, đã gitignore).
- Giữ 30 bản gần nhất, tự dọn bản cũ. Đổi bằng `BACKUP_KEEP`.

### Lưu ra NGOÀI máy này — đã bật

Lưu một chỗ ngay trên máy đang chạy là **chưa phải backup**: máy hỏng, mất máy, hay
đổi máy là mất luôn cả dữ liệu lẫn bản sao lưu.

Script **tự dò thư mục Google Drive**, thấy thì lưu thêm một bản vào đó. Cố ý không
ghi cứng `G:\My Drive`: chữ cái ổ của Drive for desktop không cố định (tuỳ máy đã
dùng tới ổ nào), và nếu cài kiểu "thư mục" thì nó lại nằm trong hồ sơ người dùng.
Dò cả ổ D:–Z: (`My Drive` / `Drive của tôi`) lẫn `%USERPROFILE%\Google Drive`.

Máy hiện tại (03/09/2026): Drive for desktop đã cài, gắn ở **ổ G:**, nên mỗi lần
sao lưu ra **2 bản**:

    E:\project\homestay\_sao-luu\                      (khôi phục nhanh)
    G:\My Drive\SabiHome - Sao luu du lieu\             (Drive tự đồng bộ lên mây)

Đổi máy thì chỉ cần cài Drive, đăng nhập `haotran12380@gmail.com`, thư mục đó hiện
ra là có lại đủ bản sao lưu.

Muốn chỉ định tay (VD thêm ổ cứng ngoài) thì đặt `BACKUP_DIR`, nhiều chỗ ngăn bằng
dấu chấm phẩy — lúc đó script dùng đúng danh sách đó, không tự dò nữa:

    set BACKUP_DIR=E:\project\homestay\_sao-luu;D:\o-cung-ngoai\sao-luu

Script đọc lại kiểm chứng **riêng từng chỗ** và báo riêng chỗ nào hỏng — chạy tự
động hằng đêm mà im lặng bỏ qua một chỗ thì vài tháng sau mới phát hiện chỗ đó rỗng.
- Ghi xong **tự đọc lại kiểm chứng** — bản sao lưu hỏng mà tưởng là có mới là tình huống tệ nhất.
- Chỉ sao lưu DỮ LIỆU. Cấu trúc bảng nằm ở `prisma/schema.prisma`, đã có trong git.

**Hẹn giờ chạy hằng đêm** (Windows, chạy PowerShell dưới quyền admin một lần):

```powershell
$hd = "E:\project\homestay\homestay-backend"
schtasks /create /tn "SabiHome sao luu" /tr "cmd /c cd /d $hd && node scripts\sao-luu.mjs" /sc daily /st 02:00 /f
```

Máy phải bật lúc 2 giờ sáng. Nếu hay tắt máy thì đổi `/sc daily /st 02:00` thành
`/sc onlogon` để chạy mỗi lần đăng nhập.

### Khôi phục

```
node scripts/phuc-hoi.mjs ..\_sao-luu\<file>.json.gz              # xem trước, KHÔNG ghi
node scripts/phuc-hoi.mjs ..\_sao-luu\<file>.json.gz --ghi-that   # ghi đè thật
```

`--ghi-that` **xoá sạch mọi bảng rồi chèn lại từ file**. Dữ liệu phát sinh sau thời điểm
sao lưu sẽ mất. Luôn chạy `sao-luu.mjs` trước khi khôi phục — lỡ chọn nhầm file còn quay lại được.

### Đường khôi phục ĐÃ diễn tập thật (03/09/2026)

Một bản sao lưu chưa từng khôi phục thử thì chưa gọi là bản sao lưu. Đã diễn tập
đủ kịch bản trên **nhánh nháp** của Neon (nhánh chính không đụng tới):

    xoá sạch 51 booking + 88 charge   -> mất thật, còn 0
    chạy phuc-hoi.mjs --ghi-that      -> 274/274 dòng
    đối chiếu dấu vân tay             -> 18/18 khớp

Không chỉ đếm số dòng — đối chiếu cả **tổng tiền phòng 534.000.000đ**, **tổng tiền
cọc 194.600.000đ**, và **từng trường của 5 booking** (tên khách, SĐT, ngày nhận/trả,
tiền, trạng thái). Kèm một phép nữa: sau khi khôi phục, tạo bản ghi mới có bị đụng
id cũ không — Postgres không tự đẩy bộ đếm id lên theo dữ liệu chèn tay, không sửa
thì host tạo booking đầu tiên sau khôi phục là gãy ngay. `phuc-hoi.mjs` có bước
`setval`, đã kiểm: Host mới lấy id 4 (max cũ 3), Home mới lấy id 10 (max cũ 9).

Muốn diễn tập lại (nên làm sau mỗi lần đổi schema):

1. Neon Console → project → **Branches** → **New Branch**, đặt tên `thu-phuc-hoi`,
   Auto-delete **After 1 day**, kiểu **Branch data and schema**.
2. **Connect** → chọn nhánh vừa tạo → copy chuỗi kết nối.
3. Chạy:

       set TEST_DB_URL=<chuỗi của nhánh nháp>
       node scripts/thu-kich-ban-mat-du-lieu.mjs truoc

       set DATABASE_URL=<chuỗi của nhánh nháp>
       node scripts/phuc-hoi.mjs ..\_sao-luu\<file>.json.gz --ghi-that

       set DATABASE_URL=            (trả lại, để khỏi lỡ tay chạy tiếp trên nhánh nháp)
       node scripts/thu-kich-ban-mat-du-lieu.mjs sau
       node scripts/thu-bo-dem-id.mjs

Cả hai script thử đều **tự từ chối chạy** nếu `TEST_DB_URL` trùng endpoint với
`DATABASE_URL` thật — đã thử cố tình đưa URL thật vào, nó dừng đúng.
`phuc-hoi.mjs` cũng in **ĐANG NHẮM VÀO: \<host\>** trước khi làm gì: khôi phục nhầm
vào nhánh chính trong khi tưởng đang thử trên nhánh nháp là hỏng không cứu được.

## 9. Lỗi trong route không còn giết được app

Express 4 **không bắt lỗi trong hàm async**. Trước đây 46/55 route async không có
try/catch, nên chỉ cần Neon chớp một nhịp là lời hứa bị từ chối mà không ai bắt →
Node giết luôn tiến trình → Render Free chỉ có một instance nên cả app sập.

`src/lib/router-an-toan.js` bọc ở tầng Router: mọi file route dùng `routerAnToan()`
thay cho `Router()`, từ đó handler async ném lỗi là tự chuyển sang `next(err)` →
rơi vào error handler ở `server.js`.

**Viết route mới thì cứ viết async bình thường, không cần try/catch.** Nhưng nhớ
file route mới phải dùng `routerAnToan()`; chạy `node scripts/doi-router.mjs` là nó
tự đổi giúp.

`server.js` còn bắt `unhandledRejection` / `uncaughtException` và **cố ý không tắt máy** —
app chỉ có một instance, sai một request còn hơn sập cả app.

Kiểm chứng: `node scripts/thu-boc-loi.mjs` (12 phép, không đụng database).

---

## 🗓️ GIÁ THEO LOẠI ĐÊM & NGUỒN LỊCH (09/09/2026)

### Auto-Deploy đã TẮT trên cả hai service

Trước đây `homestay-backend` để **Auto-Deploy = On Commit**, và Build Command có
`prisma migrate deploy`. Nghĩa là **push code là database thật tự đổi cấu trúc**.
Ngày 09/09 đã phát hiện khi migration `20260909160000` tự chạy lúc 15:42 UTC, một
phút sau khi push, dù không ai bấm gì.

Từ nay **cả `homestay-backend` lẫn `sabi-marketplace` đều Auto-Deploy = Off.**
Quy trình: push → báo chủ nhà → chủ nhà bấm **Manual Deploy → Deploy latest commit**.
Migration chạy trong bước build của lần deploy đó, tức là nằm dưới nút bấm của người.

**Đừng bật lại Auto-Deploy** trừ khi bỏ hẳn `migrate deploy` khỏi Build Command.

### Quy trình migration an toàn

1. `node scripts/sao-luu.mjs` — luôn sao lưu trước.
2. Sửa `prisma/schema.prisma`, rồi `npx prisma format`.
3. Sinh SQL: `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma
   --to-schema-datamodel prisma/schema.prisma --script > prisma/migrations/<tem>_<ten>/migration.sql`
4. Neon → Branches → New Branch từ `production`, auto-delete **After 1 day**,
   chọn **Branch data and schema**. Dán chuỗi kết nối vào `.env` thành `DATABASE_URL_THU`.
5. `node scripts/thu-migration.mjs` — áp lên NHÁNH. Script tự chặn nếu chuỗi trùng production.
6. `node scripts/kiem-cot-moi.mjs` — kiểm cột, enum, và **so số dòng với bản sao lưu mới nhất**
   (không ghim số cứng: chủ nhà vẫn đang nhập booking thật trong lúc mình làm).
7. Sạch rồi mới push + nhờ chủ nhà Manual Deploy.

Script phụ: `scripts/xem-lich-su-migration.mjs` (migration nào áp lúc nào, cả hai DB),
`scripts/soi-thay-doi.mjs` (so từng id với bản sao lưu, chỉ ra dòng nào mất).

### Cuối tuần là đêm nào — do TỪNG CĂN quyết định

`Home.cuoiTuanGom` — enum `CuoiTuanGom`: `T6_T7` · `T6_T7_CN` (mặc định) · `T7_CN` · `T7`.

Mặc định `T6_T7_CN` đúng bằng cách `bookingService` tính từ đầu, nên 9 căn cũ và 53
booking cũ không đổi một đồng nào. Host đổi được cho từng căn vì mỗi căn một kiểu
khách: villa nhóm đông thì đêm CN vẫn đông, căn nhỏ cho đôi đi làm thì đêm CN đã vắng.

Một "đêm" tính theo **ngày nhận** của đêm đó: đêm CN = tối chủ nhật, sáng T2 trả phòng.

Hàm dùng chung: `isWeekendNight(date, gom)` trong `services/bookingService.js`.
**App nội bộ và chợ phải gọi cùng hàm này** — lệch nhau là sales báo khách một giá,
chủ nhà nhận một giá khác.

### Giá chợ theo ba loại đêm

Cột mới trên `Home` (đều nullable, thiếu thì tự lùi về mức dưới):

| Cơ chế | Thường | Cuối tuần | Lễ |
|---|---|---|---|
| A · % giá bán | `listPrice` | `listPriceWeekend` | `listPriceHoliday` |
| B · giá sàn + kê | `floorPrice` | `floorPriceWeekend` | `floorPriceHoliday` |
| B · mức kê | `markupMin` | `markupMin` | `markupHoliday` |

**Cơ chế A cố ý KHÔNG có % riêng cho ngày lễ** — đêm lễ giá cao thì hoa hồng tự cao,
cùng một con số phần trăm. Chủ nhà đã chốt như vậy.

`markupMax` giữ lại cho dữ liệu cũ nhưng **mô hình mới không dùng**: host quy định
MỘT mức kê, sales chỉ được **cắt bớt** phần của mình để giảm giá cho khách. Sales
không tự đặt mức kê.

`routes/cho.js` trả `gia.dem.{thuong,cuoiTuan,le}` mỗi loại gồm `{khachTra, hoaHong, hostNhan}`.
Có trả `hostNhan` — mockup đã chốt sales nhìn thấy phần chia tiền (nằm trong khối gập,
kèm nhắc "đừng mở khi đang đưa điện thoại cho khách"). Giấu số đó chỉ khiến sales tính
nhẩm sai rồi cãi nhau với chủ nhà.

### 4 mức tin cậy lịch

Cột: `lichNguon` (enum `ChoNguonLich`: APP · ICAL · SCRIPT · SHEET), `lichLink`,
`lichSheetTab`, `lichSheetCot`, `lichKey`, `lichDongBoLuc`, `lichLoiTu`, `lichNhatKy`.

**Mức KHÔNG lưu thành cột** — suy ra lúc đọc trong `tinhMucLich()` của `cho.js`:

| Nguồn | Mức |
|---|---|
| APP (dùng app nội bộ) | ① Lịch thật |
| ICAL, SCRIPT | ② Tự động |
| SHEET | ③ Tham khảo |
| chưa nối, hoặc lỗi liên tục > 24h | ④ Chưa có lịch |

Lưu hai chỗ thì sớm muộn lệch: cột ghi mức ① mà thực tế hai ngày không đọc được lịch.

**Luật chống gãy im lặng:** lịch KHÔNG ĐỔI là bình thường (mùa ế thì trống là câu trả
lời đúng), không bị hạ mức. Chỉ **đọc không được** liên tục quá 24 giờ mới hạ xuống ④.

**Ngày "chưa có lịch, gọi chủ nhà" (chốt 13/12/2026):** căn đọc Sheet, ngày nào không đọc
được ô thì KHÔNG được hiện trống — tháng chưa có tab, phần bảng bị dòng trống cắt, ô màu theme
/ xám đậm, ngày sau `lichDongBoLuc` + 3 tháng, hoặc chưa đồng bộ lần nào. Trong khoảng đã đọc,
bộ đồng bộ ghi LichKhoa SHEET với ghiChu "Sheet: chưa có lịch" / "Sheet: chưa rõ màu"; ngoài
khoảng thì suy lúc đọc. Logic ở `src/lib/lich-chua-ro.js`. API chợ vẫn trả `trangThai: 'ban'`
cho các ngày này (màn chợ cũ chỉ biết ban/trống → hiện BẬN, an toàn) kèm `chuaRo: true`; dải
14 đêm có thêm mảng `chuaRo`; lọc theo ngày trả riêng `idCanChuaCoLich`. Màn chợ (repo sabicho)
cần sửa để hiện chữ "Chưa có lịch, gọi chủ nhà". Kiểm: `node scripts/thu-lich-chua-ro.mjs`.

`CHON_CHO` không trả `lichLink` / `lichSheetTab` / `lichKey` cho sales — đó là cấu
hình riêng của host.

## 📋 Báo khách in/out mỗi ngày (13/12/2026)

`GET /v1/bao-khach?ngay=YYYY-MM-DD` (mặc định hôm nay giờ VN) trả khách nhận nhà và trả nhà
trong ngày cho lịch gửi tự động mỗi sáng. Không qua JWT: header `X-Bao-Khach-Token` so với biến
môi trường `BAO_KHACH_TOKEN` (≥ 32 ký tự, thiếu thì đường này tắt, trả 503). Chỉ đọc đúng một host
`BAO_KHACH_HOST_ID`. Trả: tên khách, SĐT, căn, giờ, số khách, ngày nhận/trả, trạng thái, ghi chú.
Không trả tiền. Booking trong thùng rác tự bị loại. Rate limit 20 lần / 15 phút.
Code: `src/lib/bao-khach.js` (logic, không import prisma) + `src/routes/baoKhach.js`, gắn trong
`server.js` TRƯỚC `authMiddleware`. Kiểm: `node scripts/thu-bao-khach.mjs` (không cần DB).
