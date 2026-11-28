# CẨM NANG HƯỚNG DẪN CHI TIẾT DỰ ÁN CỔNG THÔNG TIN LỚP DA26TTNT
*(Tài liệu dành cho người mới bắt đầu tìm hiểu từ con số 0 đến khi làm chủ toàn bộ mã nguồn & hệ thống triển khai)*

---

## MỤC LỤC
1. [Phần 1: Bức tranh toàn cảnh — Dự án này là gì và chạy như thế nào?](#phần-1-bức-tranh-toàn-cảnh--dự-án-này-là-gì-và-chạy-như-thế-nào)
2. [Phần 2: Bộ công nghệ sử dụng (Giải thích dễ hiểu cho người mới)](#phần-2-bộ-công-nghệ-sử-dụng-giải-thích-dễ-hiểu-cho-người-mới)
3. [Phần 3: Bản đồ thư mục dự án — Từng file làm nhiệm vụ gì?](#phần-3-bản-đồ-thư-mục-dự-án--từng-file-làm-nhiệm-vụ-gì)
4. [Phần 4: Giải phẫu Cơ sở dữ liệu (11 bảng dữ liệu trong dự án)](#phần-4-giải-phẫu-cơ-sở-dữ-liệu-11-bảng-dữ-liệu-trong-dự-án)
5. [Phần 5: Cách xem và chỉnh sửa trực tiếp các bảng Cơ sở dữ liệu](#phần-5-cách-xem-và-chỉnh-sửa-trực-tiếp-các-bảng-cơ-sở-dữ-liệu)
6. [Phần 6: Giải thích chi tiết 5 luồng chức năng cốt lõi](#phần-6-giải-thích-chi-tiết-5-luồng-chức-năng-cốt-lõi)
7. [Phần 7: Kiến trúc triển khai lên Internet (GitHub + Vercel + Neon)](#phần-7-kiến-trúc-triển-khai-lên-internet-github--vercel--neon)
8. [Phần 8: Sổ tay lệnh chạy dự án, Đổi mật khẩu & Xử lý lỗi thường gặp](#phần-8-sổ-tay-lệnh-chạy-dự-án-đổi-mật-khẩu--xử-lý-lỗi-thường-gặp)

---

## Phần 1: Bức tranh toàn cảnh — Dự án này là gì và chạy như thế nào?

### 1.1. Dự án giải quyết bài toán gì?
**Cổng thông tin lớp DA26TTNT** là một ứng dụng web nội bộ dành riêng cho tập thể lớp ngành **Trí tuệ Nhân tạo (Khóa 2026)**. Thay vì quản lý danh sách lớp rời rạc trên file Excel hay tin nhắn trôi trên nhóm chat, hệ thống tập trung mọi thứ vào một nơi duy nhất:
- **Danh bạ sinh viên & Hồ sơ cá nhân:** Tra cứu họ tên, MSSV, giới tính, ngày sinh, ảnh đại diện, điểm các môn học, điểm chuyên cần & khen thưởng.
- **Ban cán sự & Cố vấn học tập:** Hiển thị rõ ai giữ chức vụ gì, nhiệm vụ ra sao, lịch tiếp sinh viên của Cố vấn học tập.
- **Bảng tin thông báo học vụ:** Đăng thông báo có phân loại, mức độ khẩn, hạn chót, đính kèm tệp tài liệu (`.pdf`, `.docx`, `.xlsx`...) và đếm chính xác ai đã đọc / chưa đọc.
- **Khu vực Quản trị:** Nhập danh sách lớp từ Excel, nhập bảng điểm từ Excel (tự động quy đổi điểm hệ 4, điểm chữ A/B/C và xếp loại học lực), chỉnh sửa hồ sơ qua hộp thoại nổi (Modal), phân quyền tài khoản.

### 1.2. Hình dung cách một trang web hoạt động (Ẩn dụ nhà hàng)
Nếu bạn mới học lập trình web, hãy hình dung hệ thống gồm **4 bộ phận** phối hợp với nhau giống như một nhà hàng:

```
[Trình duyệt người dùng]  <--->  [Giao diện React/Next.js]  <--->  [Xử lý nghiệp vụ API/Services]  <--->  [Prisma ORM]  <--->  [Kho dữ liệu PostgreSQL]
     (Khách hàng)                     (Quầy lễ tân)                      (Đầu bếp & Quản lý)             (Phiên dịch viên)         (Tủ hồ sơ / Kho nguyên liệu)
```

1. **Giao diện (Frontend — `app/**/page.tsx` & `components/*.tsx`):** Là màn hình nút bấm, bảng biểu, hộp thoại mà người dùng nhìn thấy trên Chrome/Edge.
2. **Xử lý phía máy chủ (Backend — `app/api/**/route.ts` & `lib/services/*.ts`):** Kiểm tra xem người bấm nút đã đăng nhập chưa, có đủ quyền Admin/Ban cán sự không, dữ liệu gửi lên có hợp lệ không.
3. **Phiên dịch viên CSDL (`Prisma ORM` — `prisma/schema.prisma` & `lib/prisma.ts`):** Giúp viết code TypeScript dễ đọc (như `prisma.member.findMany()`) rồi tự dịch sang ngôn ngữ SQL để nói chuyện với cơ sở dữ liệu.
4. **Cơ sở dữ liệu (`PostgreSQL`):** Kho lưu trữ vĩnh viễn toàn bộ sinh viên, tài khoản, mật khẩu đã mã hóa, điểm số và thông báo.

---

## Phần 2: Bộ công nghệ sử dụng (Giải thích dễ hiểu cho người mới)

| Công nghệ / Thư viện | Vai trò trong dự án | File đại diện trong mã nguồn |
| :--- | :--- | :--- |
| **Next.js 15 (App Router)** | Khung sườn chính (Full-stack Framework): vừa vẽ giao diện trang web, vừa chạy máy chủ API trong cùng 1 dự án. | `next.config.ts`, thư mục `app/` |
| **React 19** | Xây dựng các thành phần giao diện tương tác mượt mà (ô tìm kiếm lọc tức thì, hộp thoại chỉnh sửa nổi, chuyển tab không tải lại trang). | Thư mục `components/` |
| **TypeScript 5** | Là JavaScript có kiểm tra kiểu dữ liệu chặt chẽ, giúp phát hiện lỗi gõ sai tên biến ngay khi đang viết code. | `tsconfig.json`, mọi file `.ts`, `.tsx` |
| **CSS thuần + Biến màu (`Design Tokens`)** | Định dạng màu sắc thương hiệu xanh dương – trắng, bố cục lưới 4 thẻ thống kê, giao diện điện thoại & máy tính. | `app/design.css`, `app/globals.css` |
| **Prisma ORM 6** | Định nghĩa cấu trúc 11 bảng cơ sở dữ liệu và cung cấp công cụ trực quan **Prisma Studio** để xem bảng. | `prisma/schema.prisma`, `lib/prisma.ts` |
| **PostgreSQL 16 & Neon Cloud** | Hệ quản trị cơ sở dữ liệu quan hệ mạnh mẽ: chạy PostgreSQL 16 ở máy cá nhân và chạy **Neon Serverless PostgreSQL** trên đám mây. | Biến `DATABASE_URL` trong `.env` |
| **Zod 4** | Kiểm tra dữ liệu đầu vào (ví dụ: email đúng chuẩn, điểm phải từ 0–10, ngày sinh `dd/mm/yyyy`). | `lib/services/members.ts`, `lib/api.ts` |
| **bcryptjs & crypto (SHA-256)** | Bảo mật: băm mật khẩu một chiều bằng `bcryptjs` (12 vòng) và băm mã phiên đăng nhập bằng `SHA-256`. | `lib/auth.ts`, `lib/services/accounts.ts` |
| **SheetJS (`xlsx`)** | Đọc file Excel (`.xlsx`, `.xls`, `.csv`) khi nhập danh sách sinh viên/điểm và xuất danh sách lớp ra file Excel. | `lib/services/import.ts`, `lib/services/grade-import.ts` |
| **Vitest** | Chạy tự động **68 bài kiểm thử (unit & integration tests)** để đảm bảo sửa code không làm hỏng tính năng cũ. | `vitest.config.ts`, thư mục `tests/` |
| **GitHub + Vercel** | Lưu trữ mã nguồn trực tuyến và tự động xuất bản trang web miễn phí tại https://d-n1.vercel.app. | `.gitignore`, cấu hình dự án Vercel |

---

## Phần 3: Bản đồ thư mục dự án — Từng file làm nhiệm vụ gì?

Khi mở thư mục `d:\DA26TTNT\DA26TTNT-NMTTNT\dự án`, bạn sẽ thấy cấu trúc rất ngăn nắp theo quy tắc của **Next.js App Router**:

```text
dự án/
├── app/                          # 1. CÁC TRANG WEB (URL) & ĐƯỜNG DẪN API
│   ├── layout.tsx                # Khung HTML gốc bao bọc toàn bộ website
│   ├── design.css & globals.css  # Toàn bộ màu sắc, font chữ Be Vietnam Pro, CSS bảng, thẻ, hộp thoại Modal
│   ├── page.tsx                  # Trang chủ (/) — Banner lớp, 4 ô thống kê, Thông báo ghim, CVHT & BCS
│   ├── dang-nhap/                # Trang đăng nhập (/dang-nhap) & xử lý kiểm tra mật khẩu (actions.ts)
│   ├── kich-hoat/                # Trang kích hoạt tài khoản qua link mời (/kich-hoat?token=...)
│   ├── thanh-vien/
│   │   ├── page.tsx              # Trang Danh sách thành viên (/thanh-vien) + Xuất Excel + In sổ bộ
│   │   └── [id]/page.tsx         # Trang Chi tiết hồ sơ 1 sinh viên (/thanh-vien/cm...) + Bảng điểm môn học
│   ├── ban-can-su/page.tsx       # Trang Cơ cấu Ban cán sự lớp (/ban-can-su)
│   ├── co-van/page.tsx           # Trang Thông tin Cố vấn học tập (/co-van)
│   ├── thong-bao/
│   │   ├── page.tsx              # Trang Bảng tin thông báo (/thong-bao)
│   │   └── [id]/page.tsx         # Trang Đọc chi tiết 1 thông báo & tải tệp đính kèm
│   ├── quan-tri/
│   │   ├── page.tsx              # Trang Tổng quan Quản trị (/quan-tri)
│   │   └── [section]/page.tsx    # 5 phân mục quản trị: thanh-vien, ban-can-su, co-van, thong-bao, tai-khoan
│   └── api/                      # CÁC CỔNG API BACKEND (nhận JSON/FormData từ trình duyệt)
│       ├── members/              # Thêm/sửa/xóa thành viên, tải ảnh đại diện đơn lẻ & hàng loạt
│       ├── positions/            # Gán / gỡ chức vụ Ban cán sự
│       ├── advisor/              # Lưu thông tin Cố vấn học tập
│       ├── announcements/        # Tạo/sửa/đăng thông báo, đính kèm tệp, đánh dấu đã đọc
│       ├── import/               # Xem trước & xác nhận nhập sinh viên từ Excel/CSV
│       ├── grades/import/        # Nhập điểm môn học từ Excel
│       └── accounts/             # Mời người dùng, đổi vai trò, khóa/mở khóa tài khoản
│
├── components/                   # 2. CÁC MẢNH GHÉP GIAO DIỆN TÁI SỬ DỤNG
│   ├── app-shell.tsx             # Thanh menu bên trái (Sidebar) + Thanh tìm kiếm & thông tin tài khoản trên cùng
│   ├── members-directory.tsx     # Bộ lọc trực tiếp (Live Search) có dấu/không dấu, chuyển tab Tất cả/BCS/Thành viên
│   ├── member-edit-modal.tsx     # Hộp thoại nổi (Modal 3 tab) chỉnh sửa hồ sơ, điểm rèn luyện & chức vụ BCS
│   ├── add-member-box.tsx        # Khung thêm mới thủ công 1 thành viên (hỗ trợ ghi đè nếu trùng MSSV)
│   ├── import-wizard.tsx         # Trình thuật sĩ 3 bước nhập danh sách lớp từ file Excel/CSV
│   ├── grade-import.tsx          # Công cụ tải file Excel bảng điểm môn học
│   ├── batch-avatar-import.tsx   # Tải hàng loạt ảnh thẻ tự động khớp theo MSSV hoặc tên không dấu
│   ├── announcement-composer.tsx # Khung soạn thảo và đăng thông báo mới
│   └── api-form.tsx              # Form thông minh tự động gửi dữ liệu lên API và làm mới giao diện
│
├── lib/                          # 3. TRÁI TIM XỬ LÝ LOGIC, BẢO MẬT & DỊCH VỤ DỮ LIỆU
│   ├── prisma.ts                 # Khởi tạo kết nối duy nhất tới PostgreSQL
│   ├── auth.ts                   # Quản lý phiên đăng nhập Cookie, kiểm tra phân quyền MEMBER/CLASS_OFFICER/ADMIN
│   ├── api.ts                    # Bọc các API route: chống giả mạo CSRF, kiểm tra quyền, xóa cache giao diện (revalidatePath)
│   ├── grades.ts                 # Công thức quy đổi điểm hệ 10 -> hệ 4, điểm chữ (A+, A, B+...) và xếp loại GPA
│   ├── storage.ts                # Kiểm tra chữ ký byte thật của file (magic bytes) & lưu trữ an toàn
│   ├── rate-limit.ts             # Chống dò mật khẩu (giới hạn số lần đăng nhập sai theo IP & email)
│   ├── audit.ts                  # Ghi nhật ký kiểm toán (ai vừa thêm/sửa/xóa dữ liệu gì, vào lúc nào)
│   └── services/                 # Xử lý nghiệp vụ CSDL cho từng mảng: members, advisor, announcements, accounts, import, grade-import, home
│
├── prisma/                       # 4. CƠ SỞ DỮ LIỆU & DỮ LIỆU MẪU
│   ├── schema.prisma             # Bản thiết kế 11 bảng dữ liệu PostgreSQL
│   ├── migrations/               # Lịch sử 6 phiên bản nâng cấp cấu trúc bảng SQL
│   └── seed.ts                   # Kịch bản nạp dữ liệu gốc (27 sinh viên DA26TTNT, 20 ảnh đại diện, BCS, CVHT, thông báo)
│
├── public/images/                # 5. ẢNH TĨNH CÔNG KHAI (Logo lớp, ảnh bìa, 20 ảnh thẻ sinh viên tại public/images/avatars/)
├── tests/                        # 6. BỘ 68 BÀI KIỂM THỬ TỰ ĐỘNG (Vitest)
├── middleware.ts                 # Người gác cổng đầu tiên: chưa có cookie đăng nhập mà vào trang nội bộ sẽ chuyển về /dang-nhap
└── package.json                  # Danh sách thư viện và các câu lệnh chạy dự án
```

---

## Phần 4: Giải phẫu Cơ sở dữ liệu (11 bảng dữ liệu trong dự án)

Toàn bộ cơ sở dữ liệu được khai báo trong file `prisma/schema.prisma`. Dưới đây là vai trò dễ hiểu của từng bảng:

```mermaid
erDiagram
    User ||--o{ Session : "đăng nhập tạo phiên"
    User ||--o| Member : "liên kết 1-1 hồ sơ SV"
    User ||--o{ Announcement : "soạn thảo"
    User ||--o{ AnnouncementRead : "đã đọc"
    User ||--o{ AuditLog : "thực hiện thao tác"
    Member ||--o{ ClassPosition : "giữ chức vụ BCS"
    Member ||--o{ SubjectGrade : "có điểm môn học"
    Announcement ||--o{ Attachment : "đính kèm file"
    Announcement ||--o{ AnnouncementRead : "ghi nhận lượt đọc"
```

| STT | Tên bảng (Model) | Giải thích dễ hiểu bảng này lưu gì? |
| :-: | :--- | :--- |
| 1 | **`User`** | **Tài khoản đăng nhập:** lưu `email`, mật khẩu đã mã hóa (`passwordHash`), tên hiển thị, vai trò (`MEMBER` / `CLASS_OFFICER` / `ADMIN`) và trạng thái (`ACTIVE` / `INVITED` / `SUSPENDED`). |
| 2 | **`Session`** | **Phiên đăng nhập:** mỗi khi đăng nhập thành công, hệ thống tạo 1 mã ngẫu nhiên lưu vào trình duyệt và lưu bản băm `tokenHash` vào bảng này (hiệu lực 7 ngày). |
| 3 | **`Member`** | **Hồ sơ sinh viên lớp DA26TTNT:** lưu `studentCode` (MSSV), `fullName`, `searchName` (tên không dấu để tìm kiếm nhanh), `gender` (Nam/Nữ), `avatarUrl`, `birthDate`, `residence`, `attendanceScore` (chuyên cần), `rewardScore` (khen thưởng) và `userId` nối với bảng `User`. |
| 4 | **`ClassPosition`** | **Chức vụ Ban cán sự:** nối với `Member` (1 sinh viên có thể giữ 1 hoặc nhiều chức vụ kiêm nhiệm như *Lớp trưởng*, *Bí thư Chi đoàn*...). Khi gán chức vụ đầu tiên, tài khoản `User` của sinh viên đó tự nâng từ `MEMBER` lên `CLASS_OFFICER`. |
| 5 | **`SubjectGrade`** | **Bảng điểm từng môn học:** lưu mã môn (`subjectCode`), tên môn, số tín chỉ (`credits`), điểm lần 1/lần 2, điểm tổng kết hệ 10 (`final10`) của từng sinh viên. |
| 6 | **`Advisor`** | **Cố vấn học tập:** lưu họ tên học vị giảng viên CVHT, khoa/bộ môn, email, số điện thoại và lịch tiếp sinh viên. |
| 7 | **`Announcement`** | **Thông báo lớp:** lưu tiêu đề, tóm tắt, nội dung chi tiết, danh mục, mức độ (`NORMAL` / `IMPORTANT` / `URGENT`), trạng thái (`DRAFT` nháp / `PUBLISHED` đã đăng / `ARCHIVED` lưu trữ), ghim đầu trang (`pinned`) và hạn chót (`deadline`). |
| 8 | **`Attachment`** | **Tệp đính kèm thông báo:** lưu tên file gốc, dung lượng, loại file và đường dẫn lưu trữ (`storageKey`). |
| 9 | **`AnnouncementRead`** | **Lịch sử đã đọc thông báo:** lưu cặp `(userId, announcementId)` để biết sinh viên nào đã bấm xác nhận đọc thông báo nào. |
| 10 | **`ImportJob`** | **Lịch sử nhập file Excel:** lưu tên file Excel đã nhập, tổng số dòng, số dòng thêm mới/cập nhật/bỏ qua. |
| 11 | **`AuditLog` & `RateLimit`** | **Nhật ký bảo mật & Chống spam:** `AuditLog` ghi lại mọi hành động quản trị; `RateLimit` đếm số lần đăng nhập sai để chặn tấn công dò mật khẩu. |

---

## Phần 5: Cách xem và chỉnh sửa trực tiếp các bảng Cơ sở dữ liệu

Bạn có **3 cách cực kỳ trực quan** để mở xem toàn bộ 11 bảng dữ liệu (giống hệt như mở bảng tính Excel):

### Cách 1: Dùng Prisma Studio — Giao diện bảng trực quan ngay trên máy (Khuyên dùng nhất!)
Prisma đi kèm sẵn một công cụ tên là **Prisma Studio**. Khi chạy lệnh, nó sẽ mở một trang web tại địa chỉ `http://localhost:5555` cho phép bạn bấm vào từng bảng (`Member`, `User`, `ClassPosition`, `SubjectGrade`...), xem từng dòng, lọc dữ liệu, sửa ô và bấm **Save changes**.

#### A. Xem cơ sở dữ liệu trên máy cá nhân (Local PostgreSQL):
Mở **PowerShell** tại thư mục dự án (`d:\DA26TTNT\DA26TTNT-NMTTNT\dự án`) và chạy:
```powershell
npm run db:studio
```
*(Hoặc chạy trực tiếp: `npx prisma studio`)*
→ Trình duyệt sẽ tự động mở **`http://localhost:5555`**. Bạn bấm vào bảng **`Member`** hoặc **`User`** để xem toàn bộ dữ liệu!

#### B. Xem cơ sở dữ liệu ĐANG CHẠY TRÊN WEB THẬT (`https://d-n1.vercel.app` — Neon Cloud):
Khi web chạy trên Vercel, dữ liệu nằm trên đám mây **Neon PostgreSQL**. Để mở Prisma Studio kết nối thẳng vào dữ liệu của web thật, bạn chạy 2 dòng lệnh sau trong PowerShell:
```powershell
$env:DATABASE_URL="postgresql://neondb_owner:npg_3g6nTOwLbQth@ep-lingering-shape-ao0vmtdr-pooler.c-2.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
npx prisma studio
```
→ Mở `http://localhost:5555`: mọi thay đổi bạn lưu ở đây sẽ **cập nhật ngay lập tức** trên trang web thật `https://d-n1.vercel.app`!

---

### Cách 2: Xem trực tiếp trên web quản trị Neon Console (Không cần gõ lệnh)
Vì cơ sở dữ liệu của trang web thật đặt trên **Neon**, bạn có thể xem trên bất kỳ máy tính nào chỉ bằng trình duyệt:
1. Truy cập https://console.neon.tech và đăng nhập tài khoản Neon của bạn.
2. Chọn dự án chứa database `neondb`.
3. Ở thanh menu bên trái, bấm vào mục **Tables** (Bảng dữ liệu).
4. Toàn bộ 11 bảng (`Member`, `User`, `ClassPosition`, `Announcement`, `SubjectGrade`...) sẽ hiện ra ở cột trái — bấm vào bảng nào là thấy ngay dữ liệu và có thể thêm/sửa/xóa trực tiếp trên trình duyệt.

---

### Cách 3: Xem bằng câu lệnh SQL trong cửa sổ dòng lệnh (`psql`)
Nếu bạn muốn thực hành gõ lệnh SQL chuyên nghiệp trong PowerShell:

```powershell
# Kết nối vào CSDL trên máy cá nhân:
psql "postgresql://postgres:postgres@127.0.0.1:5432/da26ttnt"
```
Sau khi vào dấu nhắc `da26ttnt=#`, bạn có thể gõ các lệnh sau:
- `\dt` — Liệt kê danh sách tất cả các bảng đang có.
- `SELECT "studentCode", "fullName", gender FROM "Member" ORDER BY "studentCode";` — Xem danh sách sinh viên.
- `SELECT email, "displayName", role, status FROM "User";` — Xem danh sách tài khoản & quyền hạn.
- `\q` — Thoát khỏi cửa sổ `psql`.

---

## Phần 6: Giải thích chi tiết 5 luồng chức năng cốt lõi

### 6.1. Luồng Đăng nhập & Phân quyền 3 cấp (`MEMBER` < `CLASS_OFFICER` < `ADMIN`)
1. Khi người dùng nhập email + mật khẩu ở `/dang-nhap`, hàm `login` trong `app/dang-nhap/actions.ts` kiểm tra bảng `RateLimit` (nếu nhập sai quá 10 lần trong 15 phút sẽ tạm khóa để chống dò mật khẩu).
2. Hệ thống dùng `bcryptjs.compare()` đối chiếu mật khẩu người dùng gõ với chuỗi mã hóa `passwordHash` trong bảng `User`.
3. Nếu đúng, `createSession()` trong `lib/auth.ts` sinh ra mã ngẫu nhiên 64 ký tự hex:
   - Gắn mã gốc vào Cookie `da26ttnt_session` (`httpOnly: true` để JavaScript độc hại không đọc trộm được).
   - Chỉ lưu **bản băm SHA-256** vào bảng `Session` (nếu lộ CSDL kẻ xấu cũng không dùng được phiên đăng nhập).
4. **3 cấp quyền hạn rõ ràng:**
   - **`MEMBER` (Thành viên):** Xem trang chủ, danh sách lớp, CVHT, Ban cán sự, đọc thông báo, tự sửa thông tin liên hệ & ảnh đại diện trên hồ sơ của chính mình.
   - **`CLASS_OFFICER` (Ban cán sự):** Có toàn bộ quyền Thành viên + vào mục **Quản trị & Nhập liệu BCS** để soạn thảo, đăng thông báo học vụ và xem số lượng người đã đọc.
   - **`ADMIN` (Quản trị viên):** Toàn quyền quản lý thành viên, nhập Excel danh sách & bảng điểm, gán/gỡ Ban cán sự, cập nhật CVHT, ghim thông báo và quản lý tài khoản.

### 6.2. Luồng Tìm kiếm tức thì tiếng Việt & Liên kết Ban cán sự (`MembersDirectory`)
- Khi bạn gõ vào ô tìm kiếm ở `/thanh-vien`, component `components/members-directory.tsx` chuyển cả chuỗi tìm kiếm lẫn thông tin sinh viên (`Họ tên + MSSV + Email + Tất cả chức vụ + Giới tính`) qua hàm `removeVietnameseTones()` (bỏ dấu tiếng Việt và chuyển chữ thường).
- Sau đó tách từng từ khóa để kiểm tra khớp đồng thời (`every`). Nhờ vậy bạn gõ `"nguyen dung"` vẫn tìm ra `"Nguyễn Quốc Dũng"`, gõ `"lớp trưởng"`, `"bcs"`, `"nữ"` hay `"039"` đều ra kết quả tức thì không cần nhấn Enter.
- Khi Admin gán thêm hoặc gỡ chức vụ tại `/quan-tri/ban-can-su`, hàm `addPosition` / `removePosition` trong `lib/services/advisor.ts` tự động đồng bộ vai trò tài khoản (`MEMBER` ↔ `CLASS_OFFICER`), còn `lib/api.ts` gọi `revalidatePath("/", "layout")` để mọi trang cập nhật ngay lập tức.

### 6.3. Hộp thoại nổi chỉnh sửa thành viên (`MemberEditModal`)
- Thay vì mở khung nhỏ bên trong ô bảng dễ bị che khuất, nút **Chỉnh sửa** trong `components/member-edit-modal.tsx` dùng `createPortal(..., document.body)` để bật hộp thoại nổi chính giữa màn hình.
- Hộp thoại chia làm **3 tab rõ ràng** (*Hồ sơ & Ảnh đại diện*, *Chuyên cần & Khen thưởng*, *Phân công Ban cán sự*) giúp thao tác gọn trên 1 màn hình và tự động làm mới dữ liệu nền ngay khi bấm Lưu.

### 6.4. Luồng Nhập Excel Danh sách lớp & Tự động tính điểm GPA
- **Nhập danh sách sinh viên (`lib/services/import.ts`):** Đọc file `.xlsx` / `.csv` giữ nguyên số `0` ở đầu MSSV, tự nhận diện giới tính (`Nam`/`Nữ`), chuẩn hóa ngày sinh về `dd/mm/yyyy`, cho phép xem trước dòng mới / dòng trùng / dòng lỗi rồi lưu trọn vẹn trong **1 giao dịch (`prisma.$transaction`)** — nếu có lỗi giữa chừng sẽ hoàn tác sạch sẽ, không làm hỏng dữ liệu dở dang.
- **Quy đổi điểm tự động (`lib/grades.ts`):** Khi nhập điểm hệ 10 từ Excel, hệ thống tự động tính theo quy chế tín chỉ:
  - `≥ 9.0`: **A+** (4.0) | `≥ 8.0`: **A** (3.5) | `≥ 7.0`: **B+** (3.0) | `≥ 6.0`: **B** (2.5) | `≥ 5.0`: **C+** (2.0) | `≥ 4.0`: **C** (1.5 — Đạt) | `≥ 3.0`: **D+** (1.0) | `< 3.0`: **F** (0.0).
  - Điểm `"M"` (Miễn): tính tín chỉ tích lũy đạt nhưng không cộng vào mẫu số chia GPA.
  - Tự động xếp loại học lực theo GPA hệ 4: **Xuất sắc** (`≥ 3.6`), **Giỏi** (`≥ 3.2`), **Khá** (`≥ 2.5`), **Trung bình** (`≥ 2.0`), **Yếu** (`≥ 1.0`), **Kém** (`< 1.0`).

### 6.5. Kiểm tra chữ ký tệp tin (`Magic Bytes`) khi tải ảnh & tài liệu
- Hacker đôi khi đổi tên file độc hại `virus.exe` thành `anh.jpg`. Vì vậy `lib/storage.ts` và `app/api/members/[id]/avatar/route.ts` không tin vào đuôi file mà đọc thẳng các byte đầu tiên của file:
  - Ảnh PNG thật luôn bắt đầu bằng `89 50 4E 47`.
  - Ảnh JPEG thật luôn bắt đầu bằng `FF D8 FF`.
  - File PDF bắt đầu bằng `%PDF`, còn Word/Excel/PowerPoint (`.docx/.xlsx/.pptx`) bắt đầu bằng `PK`.

---

## Phần 7: Kiến trúc triển khai lên Internet (GitHub + Vercel + Neon)

Dự án đã được triển khai hoàn chỉnh lên Internet với mô hình đám mây hiện đại hoàn toàn miễn phí:

```text
[Máy tính của bạn (VS Code)]
        │
        │  git push origin main
        ▼
[GitHub Repository: thanhtoi25/d-n1]
        │
        │  Tự động kích hoạt Webhook (30 - 60 giây)
        ▼
[Vercel Cloud: https://d-n1.vercel.app]  <======>  [Neon Cloud PostgreSQL (Singapore)]
   (Chạy giao diện + API Next.js 15)                  (Lưu trữ dữ liệu thật trực tuyến)
```

- **Địa chỉ truy cập web chính thức:** https://d-n1.vercel.app
- **Kho mã nguồn GitHub:** https://github.com/thanhtoi25/d-n1.git (nhánh `main`)
- **Quy trình mỗi khi bạn sửa code trên máy và muốn cập nhật lên web thật:**
  Chỉ cần mở PowerShell trong thư mục dự án và chạy 3 lệnh:
  ```powershell
  git add .
  git commit -m "Mo ta thay doi cua ban"
  git push origin main
  ```
  Ngay khi lệnh `git push` chạy xong, **Vercel** sẽ tự động lấy code mới từ GitHub, chạy `prisma generate && next build` và cập nhật lên `https://d-n1.vercel.app` trong vòng chưa đầy 1 phút mà bạn không cần thao tác tay trên server!

> **Lưu ý quan trọng về bảo mật:** File `.env` (chứa mật khẩu cơ sở dữ liệu và khóa bí mật) đã được đưa vào `.gitignore` nên **không bao giờ bị đẩy lên GitHub công khai**. Thay vào đó, biến `DATABASE_URL` của Neon được cài đặt an toàn trong mục **Environment Variables** trên bảng điều khiển của Vercel.

---

## Phần 8: Sổ tay lệnh chạy dự án, Đổi mật khẩu & Xử lý lỗi thường gặp

### 8.1. Tổng hợp các câu lệnh thường dùng nhất
Mở **PowerShell** tại thư mục `d:\DA26TTNT\DA26TTNT-NMTTNT\dự án`:

| Mục đích | Câu lệnh cần gõ | Ghi chú kết quả |
| :--- | :--- | :--- |
| Cài đặt thư viện lần đầu | `npm install` | Tải thư mục `node_modules` |
| **Chạy web ở máy cá nhân** | `npm run dev` | Mở web tại `http://localhost:3000` |
| **Mở xem bảng CSDL trực quan** | `npm run db:studio` | Mở bảng dữ liệu tại `http://localhost:5555` |
| Cập nhật bảng CSDL khi sửa schema | `npm run db:migrate` | Tạo file SQL migration mới |
| Nạp lại dữ liệu mẫu ban đầu | `npm run db:seed` | Nạp 27 SV DA26TTNT, BCS, CVHT, thông báo |
| Kiểm tra lỗi kiểu dữ liệu TypeScript | `npm run typecheck` | Báo 0 lỗi là đạt chuẩn |
| Kiểm tra quy tắc code sạch ESLint | `npm run lint` | Báo 0 lỗi / cảnh báo là đạt chuẩn |
| Chạy 68 bài kiểm thử tự động | `npm test` | Tự kiểm tra toàn bộ API, phân quyền, nhập Excel |

### 8.2. Danh sách tài khoản hiện có trên hệ thống

| Vai trò | Email đăng nhập | Mật khẩu hiện tại | Chủ tài khoản |
| :--- | :--- | :--- | :--- |
| **Quản trị viên (`ADMIN`)** | `admin@da26ttnt.local` | `Da26TTNT-Local-Admin-3mK7pQ9v` | Quản trị hệ thống |
| **Quản trị viên (`ADMIN`)** | `119526039@st.tvu.edu.vn` | `Da26TTNT-Local-Admin-3mK7pQ9v` | Đặng Thành Tới |
| **Ban cán sự (`CLASS_OFFICER`)** | `119526038@st.tvu.edu.vn` | `12345678` | Thạch Ngọc Tiến |
| **Thành viên (`MEMBER`)** | `119526003@st.tvu.edu.vn` | `12345678` | Nguyễn Thành Đồng |

### 8.3. Cách đổi mật khẩu cho bất kỳ tài khoản nào (kể cả Admin)
Vì lý do bảo mật, mật khẩu trong bảng `User` không lưu chữ thô mà lưu dưới dạng chuỗi mã hóa `bcryptjs` (`$2b$12$...`). Khi muốn đổi mật khẩu cho bất kỳ email nào (ví dụ trên web thật Neon Cloud), bạn mở PowerShell tại thư mục dự án, thay email và mật khẩu mới vào lệnh sau rồi nhấn Enter:

```powershell
# 1. Trỏ tới CSDL muốn đổi (bỏ qua dòng này nếu chỉ muốn đổi ở máy cá nhân Local):
$env:DATABASE_URL="postgresql://neondb_owner:npg_3g6nTOwLbQth@ep-lingering-shape-ao0vmtdr-pooler.c-2.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"

# 2. Mã hóa mật khẩu mới bằng bcryptjs và cập nhật + đăng xuất các phiên cũ:
npx tsx -e "import { hash } from 'bcryptjs'; import { PrismaClient } from '@prisma/client'; const p = new PrismaClient(); (async () => { const h = await hash('MatKhauMoiCuaBan123', 12); const u = await p.user.update({ where: { email: 'admin@da26ttnt.local' }, data: { passwordHash: h } }); await p.session.deleteMany({ where: { userId: u.id } }); console.log('Đã đổi mật khẩu thành công cho:', u.email); await p.\$disconnect(); })();"
```

### 8.4. Giải thích nhanh một số thắc mắc hay gặp của người mới
1. **Tại sao trong thư mục `prisma/migrations` lại có tới 6 thư mục con?**
   - Giống như "lịch sử phiên bản" của cơ sở dữ liệu: mỗi lần dự án nâng cấp thêm tính năng mới (khởi tạo ban đầu → thêm link mời tài khoản → thêm chống spam `RateLimit` → thêm điểm chuyên cần → thêm bảng điểm môn học `SubjectGrade` → thêm cột giới tính `gender`), Prisma tạo 1 file `.sql` riêng để cập nhật thêm cột/bảng mới mà **không làm mất dữ liệu sinh viên cũ**.
2. **Nếu chạy `npm run dev` hoặc `npm test` báo lỗi `Can't reach database server at 127.0.0.1:5432`?**
   - Nghĩa là dịch vụ PostgreSQL 16 trên máy tính của bạn chưa bật. Chỉ cần chạy lệnh sau trong PowerShell để khởi động PostgreSQL:
     ```powershell
     & "$env:LOCALAPPDATA\Programs\PostgreSQL16\bin\pg_ctl.exe" -D "$env:LOCALAPPDATA\Programs\PostgreSQL16\data" -l "$env:LOCALAPPDATA\Programs\PostgreSQL16\logfile.log" start
     ```
3. **Tôi muốn tạo tài khoản mới cho một bạn sinh viên khác trong lớp thì làm thế nào?**
   - Đăng nhập bằng tài khoản `ADMIN` → Vào mục **Quản trị & Nhập liệu BCS** → Tab **Tài khoản & Quyền** → Điền Email, Tên hiển thị, chọn Vai trò và chọn hồ sơ sinh viên cần gắn → Bấm **Tạo lời mời** → Gửi đường link kích hoạt hiện ra cho bạn đó tự đặt mật khẩu riêng!
