Dưới đây là bản **giải thích chi tiết từng công nghệ, ngôn ngữ và thư viện** được sử dụng trong dự án **Cổng thông tin lớp DA26TTNT** (theo đúng cấu hình tại [package.json](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/package.json)), giúp bạn tự tin thuyết trình và trả lời câu hỏi phản biện của giảng viên:

---

### I. Nhóm Ngôn ngữ Lập trình & Giao diện (Languages & Styling)

#### 1. TypeScript (`v5.9.2` — `.ts`, `.tsx`)
- **Bản chất:** Là phiên bản nâng cấp của JavaScript có bổ sung **Hệ thống Kiểu dữ liệu tĩnh (Static Typing)**.
- **Tại sao dùng:** Giúp phát hiện lỗi sai tên biến, thiếu trường dữ liệu hoặc truyền sai kiểu ngay lúc đang gõ code (trước khi chạy chương trình).
- **Ứng dụng trong dự án:**
  - Dùng xuyên suốt **100% cả Frontend lẫn Backend**.
  - Khi cơ sở dữ liệu thêm cột mới (ví dụ cột `gender` vừa thêm), TypeScript tự động đồng bộ kiểu từ Database lên API và Giao diện, nếu file nào truyền sai sẽ báo lỗi ngay qua lệnh `npm run typecheck`.

#### 2. HTML5 & CSS3 (Custom Design System)
- **Bản chất:** Ngôn ngữ cấu trúc và định dạng giao diện chuẩn Web.
- **Ứng dụng trong dự án:**
  - Dự án không phụ thuộc vào bộ khung giao diện mẫu cứng nhắc mà xây dựng hệ thống **CSS Variables (Design Tokens)** riêng tại [app/design.css](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/app/design.css) và [app/globals.css](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/app/globals.css).
  - Quản lý thống nhất bảng màu học thuật (`--blue: #0b57d0`, `--green: #0d7a55`, `--red: #c62839`), font chữ tiếng Việt hiện đại **`Be Vietnam Pro`** kết hợp font đơn cách **`JetBrains Mono`** (dùng hiển thị Mã số sinh viên, Mã học phần, Thời gian).
  - Hỗ trợ **Responsive 3 kích thước màn hình** (Desktop, Tablet `<= 900px`, Mobile `<= 620px`).

---

### II. Nhóm Framework Giao diện & Máy chủ (Full-stack Framework)

#### 3. Next.js (`v15.5` — Kiến trúc App Router)
- **Bản chất:** Là Full-stack React Framework mạnh nhất hiện nay, cho phép viết cả Giao diện (Frontend) và Máy chủ API (Backend) trong cùng một dự án thống nhất.
- **Tại sao dùng:**
  - Hỗ trợ **File-based Routing** (tạo thư mục trong `app/` là tự động có đường dẫn URL tương ứng, ví dụ `app/thanh-vien/page.tsx` thành `/thanh-vien`).
  - Tích hợp sẵn **Edge Middleware** ([middleware.ts](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/middleware.ts)) đứng ở cổng ngoài cùng để chặn người dùng chưa đăng nhập trước khi họ kịp chạm vào trang nội bộ.
  - Hỗ trợ **Route Handlers** (`app/api/**/route.ts`) để xây dựng hệ thống RESTful API chuẩn chỉnh.

#### 4. React (`v19.1` — Server Components & Client Components)
- **Bản chất:** Thư viện xây dựng giao diện hướng thành phần (Component-based UI).
- **Ứng dụng đột phá trong dự án:** Dự án kết hợp 2 cơ chế của React 19:
  1. **React Server Components (RSC):** Mặc định ở các trang như [app/page.tsx](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/app/page.tsx), [app/thanh-vien/page.tsx](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/app/thanh-vien/page.tsx). Toàn bộ việc truy vấn Database diễn ra **trực tiếp trên máy chủ**, sau đó máy chủ xuất ra HTML hoàn chỉnh gửi về trình duyệt. Nhờ vậy trang tải cực nhanh và tuyệt đối không lộ thông tin kết nối Database xuống trình duyệt.
  2. **Client Components (`"use client"`):** Dùng cho các khung tương tác động trên trình duyệt như trình kéo thả ảnh hàng loạt ([components/batch-avatar-import.tsx](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/components/batch-avatar-import.tsx)), trình nhập Excel nhiều bước ([components/import-wizard.tsx](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/components/import-wizard.tsx)), hay nút xác nhận đã đọc thông báo ([components/notice-interaction-bar.tsx](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/components/notice-interaction-bar.tsx)).

#### 5. Lucide React (`v0.468`)
- **Bản chất:** Bộ thư viện icon vector (SVG) nhẹ và sắc nét cho React.
- **Ứng dụng trong dự án:** Hiển thị các biểu tượng trực quan trên thanh menu, thẻ thống kê, nhãn ghim, nút tải file Excel/PDF và trạng thái xác thực.

---

### III. Nhóm Cơ sở dữ liệu & Truy vấn (Database & ORM)

#### 6. PostgreSQL (`v16` — Hệ quản trị CSDL quan hệ)
- **Bản chất:** Hệ quản trị cơ sở dữ liệu quan hệ (RDBMS) mã nguồn mở mạnh mẽ và an toàn hàng đầu thế giới.
- **Tại sao không dùng file JSON/Excel để lưu trữ mà dùng PostgreSQL:**
  - Chống xung đột dữ liệu khi nhiều sinh viên cùng truy cập và bấm *"Xác nhận đã đọc"* tại một thời điểm.
  - Ràng buộc toàn vẹn dữ liệu chặt chẽ thông qua khóa chính (`PK`), khóa ngoại (`FK`) và ràng buộc duy nhất (`UNIQUE` cho Email và Mã số sinh viên).
  - Hỗ trợ **ACID Transaction**: Khi nhập 27 sinh viên từ Excel, nếu dòng cuối bị lỗi, PostgreSQL tự động hoàn tác (Rollback) toàn bộ để không bị nhập dở dang.

#### 7. Prisma ORM (`v6.16` — `@prisma/client` & `prisma`)
- **Bản chất:** Công cụ ánh xạ quan hệ đối tượng (Object-Relational Mapping) đóng vai trò cầu nối giữa code TypeScript và cơ sở dữ liệu PostgreSQL.
- **Ứng dụng trong dự án:**
  - Quản lý cấu trúc **10 bảng dữ liệu** rõ ràng tại [prisma/schema.prisma](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/prisma/schema.prisma) (`User`, `Session`, `Member`, `ClassPosition`, `SubjectGrade`, `Advisor`, `Announcement`, `Attachment`, `AnnouncementRead`, `AuditLog`, `ImportJob`, `RateLimit`).
  - Thay vì viết câu lệnh SQL ghép chuỗi dễ bị lỗ hổng **SQL Injection**, Prisma cung cấp các hàm truy vấn an toàn tuyệt đối (`prisma.member.findMany()`, `prisma.$transaction()`).
  - Quản lý lịch sử thay đổi cấu trúc bảng qua `prisma/migrations/` và khởi tạo dữ liệu mẫu bằng [prisma/seed.ts](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/prisma/seed.ts).

---

### IV. Nhóm Xác thực, Phân quyền & Bảo mật (Auth & Security)

#### 8. Bcryptjs (`v3.0.2`)
- **Bản chất:** Thư viện băm mật khẩu một chiều theo thuật toán **Blowfish (bcrypt)** có kèm muối ngẫu nhiên (`Salt`).
- **Ứng dụng trong dự án ([app/dang-nhap/actions.ts](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/app/dang-nhap/actions.ts) & [lib/services/accounts.ts](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/lib/services/accounts.ts)):**
  - Không bao giờ lưu mật khẩu thô (như `12345678`) vào Database. Mật khẩu được băm với độ khó **`cost = 12`** thành chuỗi mã hóa không thể dịch ngược.
  - Sử dụng kỹ thuật **`DUMMY_HASH`** khi đăng nhập: Dù người dùng nhập một email không tồn tại, hệ thống vẫn chạy hàm so sánh `bcrypt.compare` với một mã băm giả để thời gian phản hồi luôn bằng nhau, chống hacker dò xem email nào đã có tài khoản (**Chống Timing Attack**).

#### 9. Node.js Native Crypto (`SHA-256` & `randomBytes`) + HttpOnly Session Cookie
- **Bản chất:** Module mật mã học tích hợp sẵn trong nhân Node.js.
- **Ứng dụng trong dự án ([lib/auth.ts](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/lib/auth.ts)):**
  - Sinh mã phiên đăng nhập (`sessionToken`) và mã mời kích hoạt (`inviteToken`) ngẫu nhiên 32 bytes (64 ký tự hex).
  - Băm token bằng thuật toán **`SHA-256`** trước khi lưu vào bảng `Session` trong Database (nếu lộ Database thì kẻ tấn công cũng không có token gốc để giả mạo phiên).
  - Lưu token trên trình duyệt bằng Cookie có bật cờ **`HttpOnly`** (chặn mã độc JavaScript đọc trộm cookie) và **`SameSite=Lax`** (chống tấn công giả mạo yêu cầu CSRF).

#### 10. Zod (`v4.1.11` — Schema Validation)
- **Bản chất:** Thư viện kiểm duyệt và ép kiểu dữ liệu đầu vào tại phía Server.
- **Tại sao dùng:** Theo nguyên tắc bảo mật *"Không bao giờ tin dữ liệu từ phía trình duyệt gửi lên"*.
- **Ứng dụng trong dự án:**
  - Mọi form thêm thành viên, nhập điểm, đăng thông báo đều được Zod kiểm tra chặt chẽ (email đúng chuẩn, điểm từ `0–10`, tiêu đề từ `3–200` ký tự, ngày sinh đúng `dd/mm/yyyy`).
  - Nếu sai, hệ thống trả về mã lỗi chuẩn `422 Unprocessable Entity` chỉ rõ từng ô bị sai.

---

### V. Nhóm Xử lý Bảng tính Excel & Tệp đính kèm (Data & File Processing)

#### 11. SheetJS (`xlsx v0.18.5`)
- **Bản chất:** Thư viện chuyên đọc, phân tích và trích xuất dữ liệu từ bảng tính Excel (`.xlsx`, `.xls`) và `.csv`.
- **Ứng dụng trong dự án ([lib/services/import.ts](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/lib/services/import.ts) & [lib/services/grade-import.ts](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/lib/services/grade-import.ts)):**
  - Đọc danh sách các Sheet và dòng tiêu đề để tự động ghép cột bằng biểu thức chính quy (**Fuzzy Regex Matching**: tự hiểu `MSSV`, `Mã SV`, `Mã sinh viên` là một).
  - Xử lý ký tự ẩn **UTF-8 BOM (`\uFEFF`)** để không bị lỗi chữ tiếng Việt ở cột đầu tiên và giữ nguyên dạng chuỗi (`raw: true`) để **không bị mất số `0` ở đầu Mã số sinh viên**.

#### 12. Storage Adapter & Kiểm tra Chữ ký Tệp (`Magic Bytes` trong [lib/storage.ts](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/lib/storage.ts))
- **Bản chất:** Tầng quản lý lưu trữ tệp đính kèm và ảnh đại diện độc lập trên ổ cứng máy chủ (`storage/uploads/`).
- **Ứng dụng bảo mật cao:**
  - Nếu kẻ xấu đổi tên một file virus `hack.exe` hoặc `xss.html` thành `baocao.pdf` để tải lên, hệ thống sẽ **đọc trực tiếp các byte đầu tiên của file (Magic Bytes)**: file PDF thật phải bắt đầu bằng `%PDF`, ảnh PNG phải bắt đầu bằng `89 50 4E 47`, ảnh JPEG phải bắt đầu bằng `FF D8 FF`, file Word/Excel/PowerPoint phải bắt đầu bằng `PK`. Nếu không khớp chữ ký thật, hệ thống chặn ngay lập tức với lỗi `415 Unsupported Media Type`.

---

### VI. Nhóm Kiểm thử Tự động & Đảm bảo Chất lượng (Testing & QA)

#### 13. Vitest (`v3.2.7`)
- **Bản chất:** Framework kiểm thử tự động (Automated Testing) thế hệ mới, tốc độ cực nhanh dành cho hệ sinh thái TypeScript.
- **Ứng dụng trong dự án (`tests/*.test.ts`):**
  - Tự động tạo một không gian cơ sở dữ liệu kiểm thử riêng (`schema=test`) để không làm ảnh hưởng đến dữ liệu thật của lớp ở `schema=public`.
  - Chạy **5 bộ kiểm thử với 68 kịch bản tự động** chỉ trong ~10 giây: kiểm tra từ hàm bỏ dấu tiếng Việt, quy đổi điểm tín chỉ, phân quyền 3 cấp (`MEMBER`, `CLASS_OFFICER`, `ADMIN`), chống sửa trộm hồ sơ người khác (`403`), cho đến tự động Rollback khi nhập Excel lỗi.

#### 14. ESLint (`v9.36`) & `tsx` (`v4.20`)
- **ESLint:** Công cụ quét mã nguồn tĩnh (`npm run lint`) để đảm bảo code tuân thủ đúng chuẩn của Next.js và không có biến thừa hay lỗi cú pháp tiềm ẩn.
- **tsx:** Công cụ thực thi trực tiếp file TypeScript trên Node.js dùng để chạy kịch bản nạp dữ liệu ban đầu (`npm run db:seed` → `tsx prisma/seed.ts`).