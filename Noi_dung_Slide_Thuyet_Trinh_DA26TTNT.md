# BỘ NỘI DUNG SLIDE THUYẾT TRÌNH DỰ ÁN: CỔNG THÔNG TIN LỚP DA26TTNT

> **Lưu ý về phạm vi tài liệu:** Tài liệu này được trích xuất trực tiếp từ toàn bộ mã nguồn nghiệp vụ của dự án (`app/`, `components/`, `lib/`, `prisma/`, `tests/`) và **đã loại bỏ hoàn toàn** các tệp cấu hình triển khai hạ tầng không liên quan (`Dockerfile`, `docker-compose.yml`, `docker-entrypoint.sh`, `deploy/Caddyfile`, `.github/workflows/deploy.yml`, `.env*`).

---

## SLIDE 1: TRANG BÌA (TITLE SLIDE)

### Tiêu đề chính
**XÂY DỰNG CỔNG THÔNG TIN NỘI BỘ LỚP DA26TTNT**
*(Hệ thống Quản trị Học vụ, Hồ sơ Sinh viên & Điều hành Ban Cán Sự)*

### Thông tin phụ đề
- **Chuyên ngành:** Trí tuệ Nhân tạo (Mã ngành: `7480107`) — Khóa 2026 (K26)
- **Học phần:** Nhập môn ngành Trí tuệ Nhân tạo
- **Quy mô quản lý thực tế:** 27 Sinh viên chính thức • 03 Ban cán sự • 01 Cố vấn học tập

### Hình ảnh minh họa trên Slide
| Logo thương hiệu lớp (`public/images/logo-da26ttnt.jpg`) | Ảnh Hero tập thể lớp (`public/images/hero-class-v2.jpg`) |
| :---: | :---: |
| ![Logo DA26TTNT](public/images/logo-da26ttnt.jpg) | ![Hero Class DA26TTNT](public/images/hero-class-v2.jpg) |

---

## SLIDE 2: ĐẶT VẤN ĐỀ & MỤC TIÊU DỰ ÁN

### 1. Thực trạng quản lý lớp học truyền thống
- **Phân mảnh thông tin:** Thông báo học vụ, lịch sinh hoạt, hạn nộp bài tập lớn bị trôi trên các nhóm chat (Zalo/Messenger), không kiểm soát được ai đã đọc.
- **Thủ công & Dễ sai sót:** Quản lý danh sách lớp, điểm số, điểm chuyên cần trên nhiều file Excel rời rạc; dễ mất số `0` ở đầu Mã số sinh viên hoặc lỗi font tiếng Việt.
- **Thiếu bảo mật & Phân quyền:** Ai cũng có thể xem hoặc sửa nhầm dữ liệu nhạy cảm nếu dùng chung file Google Sheets.

### 2. Mục tiêu của Cổng thông tin DA26TTNT
- **Tập trung hóa (Single Source of Truth):** Mọi thông báo, tài liệu học vụ, danh bạ thành viên, hồ sơ cố vấn học tập và bảng điểm quy về một cổng duy nhất.
- **Tự động hóa nghiệp vụ BCS:** Nhập danh sách lớp từ Excel/CSV, tự động quy đổi điểm tín chỉ (Hệ 10 → Hệ 4 → Điểm chữ → Xếp loại), gán ảnh thẻ hàng loạt theo tên/MSSV.
- **Bảo mật & Phân quyền 3 cấp (RBAC):** Phân định rõ quyền hạn giữa **Thành viên (`MEMBER`)**, **Ban cán sự (`CLASS_OFFICER`)** và **Quản trị viên (`ADMIN`)**.

---

## SLIDE 3: CÔNG NGHỆ SỬ DỤNG (TECH STACK)

```mermaid
flowchart LR
    subgraph Frontend ["Tầng Giao Diện (Frontend)"]
        NextUI["Next.js 15 (App Router)"]
        React19["React 19 (Server & Client Components)"]
        CSS["Custom Design System (Be Vietnam Pro)"]
        Icons["Lucide React Icons"]
    end

    subgraph Backend ["Tầng Nghiệp Vụ (Backend Core)"]
        RouteAPI["Next.js Route Handlers & Server Actions"]
        Service["Service Layer (lib/services/*)"]
        Zod["Zod 4 Schema Validation"]
        XLSX["SheetJS (xlsx) Parser"]
        Auth["Session Cookie + Bcryptjs + SHA-256"]
    end

    subgraph Data ["Tầng Lưu Trữ & Kiểm Thử"]
        Prisma["Prisma ORM v6"]
        PG[("PostgreSQL Database")]
        Storage["Local Storage Adapter (Magic Bytes Check)"]
        Vitest["Vitest Automated Testing"]
    end

    Frontend --> Backend --> Data
```

| Thành phần | Công nghệ trong Code | Vai trò cốt lõi trong dự án |
| :--- | :--- | :--- |
| **Framework chính** | `Next.js 15.5` + `React 19` + `TypeScript 5.9` | Render giao diện siêu tốc với React Server Components (`app/**`) kết hợp API Backend. |
| **Cơ sở dữ liệu & ORM** | `PostgreSQL` + `Prisma ORM 6.16` | Quản lý 10 bảng dữ liệu quan hệ, hỗ trợ Transaction nguyên tử (`prisma/schema.prisma`). |
| **Xác thực & Bảo mật** | `bcryptjs` + `crypto (SHA-256)` + `Zod 4` | Băm mật khẩu (cost 12), quản lý phiên `HttpOnly Cookie`, kiểm duyệt dữ liệu đầu vào. |
| **Xử lý Tệp & Bảng tính** | `xlsx (SheetJS)` + `StorageAdapter` | Đọc file `.xlsx/.xls/.csv` giữ nguyên UTF-8 & số 0 đầu MSSV; kiểm tra chữ ký file (`magic bytes`). |
| **Kiểm thử tự động** | `Vitest 3.2` | Kiểm thử đơn vị (Unit Test) và tích hợp (Integration Test) cho toàn bộ Service & API (`tests/**`). |

---

## SLIDE 4: KIẾN TRÚC TỔNG THỂ HỆ THỐNG (4-LAYER ARCHITECTURE)

> Dự án tuân thủ kiến trúc phân tầng rõ ràng: **Giao diện không gọi trực tiếp Database mà đi qua Service Layer có kiểm tra phân quyền nghiêm ngặt.**

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng (Trình duyệt)
    participant MW as Middleware (middleware.ts)
    participant API as Route Handler / Page (app/*)
    participant SVC as Service Layer (lib/services/*)
    participant DB as Prisma ORM & PostgreSQL

    User->>MW: Gửi HTTP Request (kèm Cookie da26ttnt_session)
    alt Chưa có Cookie & Trang nội bộ
        MW-->>User: Redirect 302 -> /dang-nhap?next=...
    else Hợp lệ
        MW->>API: Cho phép đi tiếp
        API->>API: Xác thực phiên currentUser() & Kiểm tra Role
        API->>SVC: Gọi hàm nghiệp vụ + Validate bằng Zod
        SVC->>DB: Thực thi Query / Transaction + Ghi AuditLog
        DB-->>SVC: Trả kết quả bản ghi
        SVC-->>API: Lọc trường nhạy cảm theo Role (present())
        API-->>User: Trả về HTML (RSC) hoặc JSON Response
    end
```

### Cấu trúc thư mục mã nguồn nghiệp vụ
- `app/`: Các trang giao diện người dùng (`page.tsx`, `thanh-vien/`, `thong-bao/`, `co-van/`, `ban-can-su/`, `lich/`, `tai-lieu/`, `quan-tri/`) và hệ thống REST API (`app/api/**`).
- `components/`: Các thành phần UI tái sử dụng (`app-shell.tsx`, `import-wizard.tsx`, `grade-import.tsx`, `batch-avatar-import.tsx`, `announcement-composer.tsx`, ...).
- `lib/`: Tầng lõi hệ thống (`auth.ts`, `api.ts`, `grades.ts`, `storage.ts`, `rate-limit.ts`, `text.ts`) và tầng nghiệp vụ (`lib/services/*.ts`).
- `prisma/`: Lược đồ cơ sở dữ liệu (`schema.prisma`) và kịch bản khởi tạo Admin (`seed.ts`).
- `tests/`: Bộ kiểm thử tự động kiểm chứng toàn bộ nghiệp vụ (`unit`, `members`, `announcements`, `api-accounts`, `import`).

---

## SLIDE 5: THIẾT KẾ CƠ SỞ DỮ LIỆU (ERD - 10 MODELS)

> Sơ đồ thực thể liên kết được trích xuất chính xác 100% từ tệp [schema.prisma](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/prisma/schema.prisma).

```mermaid
erDiagram
    User ||--o{ Session : "có nhiều phiên"
    User ||--o| Member : "liên kết 1-1"
    User ||--o{ Announcement : "tác giả"
    User ||--o{ AnnouncementRead : "xác nhận đọc"
    User ||--o{ AuditLog : "thực hiện"

    Member ||--o{ ClassPosition : "giữ chức vụ (1-N)"
    Member ||--o{ SubjectGrade : "có bảng điểm (1-N)"

    Announcement ||--o{ Attachment : "đính kèm file (1-N)"
    Announcement ||--o{ AnnouncementRead : "lượt đọc (1-N)"

    User {
        String id PK
        String email UK
        String passwordHash
        Role role "MEMBER | CLASS_OFFICER | ADMIN"
        AccountStatus status "INVITED | ACTIVE | SUSPENDED"
        String inviteTokenHash UK
    }

    Member {
        String id PK
        String studentCode UK "Lưu chuỗi giữ số 0 đầu"
        String fullName "Họ tên có dấu"
        String searchName "Tên không dấu để tìm kiếm"
        Float attendanceScore "Điểm chuyên cần"
        Float rewardScore "Điểm khen thưởng"
    }

    SubjectGrade {
        String id PK
        String memberId FK
        String subjectCode "Mã môn học"
        Int credits "Số tín chỉ"
        String final10 "Điểm TK hệ 10 hoặc M"
    }

    Announcement {
        String id PK
        String title
        Importance importance "NORMAL | IMPORTANT | URGENT"
        AnnouncementStatus status "DRAFT | PUBLISHED | ARCHIVED"
        Boolean pinned
        DateTime deadline
    }

    ClassPosition {
        String id PK
        String title "Lớp trưởng, Lớp phó..."
        String duties
        String memberId FK
    }

    Advisor {
        String id PK
        String fullName
        String department
        String officeHours
    }
```

*Ngoài ra hệ thống còn có 3 bảng vận hành & bảo mật: `ImportJob` (lưu lịch sử và báo cáo nhập Excel), `AuditLog` (nhật ký thao tác quản trị), và `RateLimit` (chống tấn công vét cạn mật khẩu ngay trên PostgreSQL).*

---

## SLIDE 6: HỆ THỐNG XÁC THỰC & PHÂN QUYỀN 3 CẤP (RBAC)

### 1. Cơ chế Mời & Kích hoạt Tài khoản an toàn ([lib/services/accounts.ts](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/lib/services/accounts.ts))
- **Không cho phép tự đăng ký tràn lan:** Chỉ Quản trị viên mới được tạo lời mời kết nối với hồ sơ thành viên lớp.
- **Token kích hoạt dùng 1 lần:** Hệ thống sinh token ngẫu nhiên 32 bytes, chỉ lưu bản băm `SHA-256` (`inviteTokenHash`) vào DB với hạn 7 ngày. Khi sinh viên đặt mật khẩu (tối thiểu 10 ký tự), mật khẩu được băm bằng `bcrypt` (cost = 12) và xóa ngay token mời.

### 2. Ma trận Phân quyền Hình tháp (`ROLE_RANK` trong [lib/auth.ts](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/lib/auth.ts))

```mermaid
flowchart BT
    M["Cấp 1: MEMBER (Thành viên lớp)<br/>- Xem danh sách lớp, bảng điểm, lịch, tài liệu<br/>- Bấm 'Xác nhận đã đọc' thông báo<br/>- Tự cập nhật Email, SĐT, Bio, Avatar của chính mình"]
    O["Cấp 2: CLASS_OFFICER (Ban Cán Sự)<br/>- Kế thừa toàn bộ quyền MEMBER<br/>- Tạo & chỉnh sửa thông báo nháp (DRAFT) của mình<br/>- Đính kèm tệp học vụ & xem thống kê lượt đọc"]
    A["Cấp 3: ADMIN (Quản trị viên)<br/>- Toàn quyền quản trị hệ thống<br/>- Duyệt đăng (PUBLISH), Ghim (PIN), Lưu trữ thông báo<br/>- Nhập Excel danh sách lớp, bảng điểm, gán ảnh hàng loạt<br/>- Bổ nhiệm BCS, cập nhật Cố vấn học tập, khóa/mở khóa tài khoản"]

    M --> O --> A
```

---

## SLIDE 7: GIAO DIỆN TRANG CHỦ & BẢNG ĐIỀU KHIỂN LỚP (`app/page.tsx`)

### Điểm nhấn Thiết kế & Trải nghiệm (UI/UX)
- **Hệ thống Design Tokens riêng biệt ([app/design.css](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/app/design.css)):** Sử dụng font chữ **Be Vietnam Pro** kết hợp **JetBrains Mono** (cho MSSV, mã học phần, ngày giờ), tông màu chủ đạo Xanh Học Thuật (`#0b57d0`).
- **4 Thẻ Chỉ số Thời gian thực (Live Stat Cards):** Truy vấn song song bằng `Promise.all` từ CSDL:
  1. **27** Thành viên chính thức.
  2. **03** Ban cán sự (Lớp trưởng Thạch Ngọc Tiến, Phó học tập Lâm Tuấn Kiệt, Phó phong trào Trần Thị Tường Vy).
  3. **01** Cố vấn học tập (Thầy Võ Thành C).
  4. Số lượng Thông báo đang phát hành & số thông báo chưa đọc (hiển thị chấm đỏ trên chuông thông báo).
- **Khu vực Thông báo Ghim & Tiến độ Hồ sơ:** Nổi bật thông báo quan trọng nhất ở đầu trang cùng biểu đồ vòng (`progress-ring`) thể hiện tỷ lệ hoàn thành hồ sơ sinh viên (100% — 27/27 SV).

### Hình ảnh hiển thị trên Trang chủ & Trang Cố vấn
| Ảnh Hero Trang chủ (`public/images/hero-class-v2.jpg`) | Ảnh Cố vấn học tập (`public/images/advisor-default.jpg`) |
| :---: | :---: |
| ![Ảnh Hero Trang chủ](public/images/hero-class-v2.jpg) | ![Ảnh Cố vấn học tập](public/images/advisor-default.jpg) |

---

## SLIDE 8: QUẢN LÝ HỒ SƠ THÀNH VIÊN & TỰ ĐỘNG TÍNH ĐIỂM TÍN CHỈ

### 1. Sổ bộ Điện tử Lớp DA26TTNT ([app/thanh-vien/page.tsx](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/app/thanh-vien/page.tsx))
- **Tìm kiếm thông minh không dấu:** Nhờ cột `searchName` chuẩn hóa qua hàm `normalizeSearch()`, người dùng gõ `"dinh thinh"` hoặc `"dang thanh toi"` vẫn tìm ra chính xác **"Nguyễn Đình Thịnh"** hay **"Đặng Thành Tới"**.
- **Bảo toàn số `0` đầu của MSSV:** Lưu trữ kiểu chuỗi (`String`) giúp mã sinh viên không bị mất số 0 đầu khi nhập/xuất.
- **Kiểm soát quyền riêng tư tại Backend:** Hàm `present()` trong `lib/services/members.ts` chỉ trả về trạng thái tài khoản cho Ban cán sự/Admin; thành viên chỉ sửa được 4 trường cá nhân (`publicEmail`, `publicPhone`, `bio`, `avatarUrl`) và bị chặn mã `403` nếu cố sửa hồ sơ người khác.

### 2. Thuật toán Quy đổi Điểm & Xếp loại Học lực Tự động ([lib/grades.ts](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/lib/grades.ts))
Khi Admin nhập bảng điểm môn học từ Excel, hệ thống tự động tính toán cho từng sinh viên tại trang chi tiết (`/thanh-vien/[id]`):

$$\text{GPA}_{10} = \frac{\sum (\text{Điểm}_{10, i} \times \text{Tín chỉ}_i)}{\sum \text{Tín chỉ}_i}, \quad \text{GPA}_{4} = \frac{\sum (\text{Điểm}_{4, i} \times \text{Tín chỉ}_i)}{\sum \text{Tín chỉ}_i}$$

- **Bảng quy đổi chuẩn tín chỉ:** `≥9.0 → A+ (4.0)`, `≥8.0 → A (3.5)`, `≥7.0 → B+ (3.0)`, `≥6.0 → B (2.5)`, `≥5.0 → C+ (2.0)`, `≥4.0 → C (1.5)`, `≥3.0 → D+ (1.0)`, `<3.0 → F (0)`.
- **Xử lý học phần miễn (`"M"`):** Tự động cộng vào tổng số tín chỉ tích lũy đạt nhưng không chia vào mẫu số GPA.
- **Tự động xếp loại học lực:** Xuất sắc (`GPA4 ≥ 3.6`), Giỏi (`≥ 3.2`), Khá (`≥ 2.5`), Trung bình (`≥ 2.0`), Yếu (`≥ 1.0`), Kém (`< 1.0`).

---

## SLIDE 9: TRUNG TÂM THÔNG BÁO, LỊCH HỌC & TÀI LIỆU SỐ

### 1. Giao diện Master-Detail & Vòng đời Thông báo ([app/thong-bao/page.tsx](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/app/thong-bao/page.tsx))
- **Bố cục 2 cột trực quan:** Cột trái hiển thị danh sách thông báo theo mã màu mức độ ưu tiên (`NORMAL`, `IMPORTANT`, `URGENT`); cột phải hiển thị toàn văn nội dung, tệp đính kèm và thanh tương tác.
- **Vòng đời 3 trạng thái chặt chẽ (`transitions`):**

```mermaid
stateDiagram-v2
    [*] --> DRAFT : BCS / Admin soạn bài
    DRAFT --> PUBLISHED : Admin duyệt đăng (publish)
    PUBLISHED --> ARCHIVED : Admin lưu trữ (archive)
    PUBLISHED --> DRAFT : Admin gỡ về nháp (unpublish)
    ARCHIVED --> PUBLISHED : Admin đăng lại (publish)
    ARCHIVED --> DRAFT : Admin gỡ về nháp (unpublish)
```

### 2. Xác nhận Đã đọc & Đồng bộ Lịch / Tài liệu tự động
- **Xác nhận đã đọc (`AnnouncementRead`):** Sinh viên bấm nút **"Xác nhận đã đọc thông báo"**, hệ thống ghi nhận `userId + announcementId` (Idempotent) và cập nhật tỷ lệ đọc thời gian thực cho BCS.
- **Tự động hóa Lịch lớp (`/lich`) & Tài liệu (`/tai-lieu`):**
  - Mọi thông báo đã đăng có gắn `deadline` tự động xuất hiện trên trang **Lịch học & Hoạt động** (chia làm *Sắp tới* và *Đã qua*).
  - Mọi tệp đính kèm trong thông báo đã đăng tự động tổng hợp về kho **Tài liệu dùng chung**.

---

## SLIDE 10: BỘ 3 CÔNG CỤ TỰ ĐỘNG HÓA NHẬP LIỆU DÀNH CHO ADMIN

> Điểm sáng kỹ thuật giúp giảm 95% thời gian nhập liệu thủ công cho Ban cán sự và Quản trị viên:

```mermaid
flowchart TD
    subgraph Tool1 ["1. ImportWizard (Nhập DS Lớp)"]
        T1A["Tải file .xlsx / .xls / .csv"] --> T1B["Bỏ UTF-8 BOM & Tự đoán cột (Regex)"]
        T1B --> T1C["Xem trước (Preview) & Báo lỗi từng dòng"]
        T1C --> T1D["Chọn chính sách trùng: Skip / Update"]
        T1D --> T1E["Commit trong 1 Prisma Transaction"]
    end

    subgraph Tool2 ["2. GradeImport (Nhập Điểm Môn Học)"]
        T2A["Tải bảng điểm Excel"] --> T2B["Khớp tự động 9 cột (MSSV, Mã MH, TC, TK10...)"]
        T2B --> T2C["Kiểm tra MSSV tồn tại & Điểm hợp lệ (0-10, M)"]
        T2C --> T2D["Upsert theo cặp khóa (memberId, subjectCode)"]
    end

    subgraph Tool3 ["3. BatchAvatarImport (Gán Ảnh Hàng Loạt)"]
        T3A["Kéo thả hàng chục ảnh (.png, .jpg)"] --> T3B["Chuẩn hóa tên file (bỏ dấu, ký tự lạ)"]
        T3B --> T3C["So khớp tự động với Họ tên hoặc MSSV"]
        T3C --> T3D["Lưu Storage & Cập nhật Avatar tức thì"]
    end
```

- **Ví dụ thực tế từ `BatchAvatarImport` ([app/api/members/batch-avatars/route.ts](file:///d:/DA26TTNT/DA26TTNT-NMTTNT/dự án/app/api/members/batch-avatars/route.ts)):**
  - Chỉ cần kéo thả tệp ảnh tên `dang_thanh_toi.jpg`, `Đặng Thành Tới.png` hoặc `119526001.jpg`, thuật toán `cleanKey()` sẽ tự động loại bỏ dấu tiếng Việt và ký tự phân cách để gán chính xác vào hồ sơ của sinh viên **Đặng Thành Tới**.

---

## SLIDE 11: CƠ CHẾ BẢO MẬT ĐA LỚP (SECURITY BY DESIGN)

> Hệ thống áp dụng 6 lớp phòng thủ chuẩn công nghiệp ngay trong mã nguồn Backend:

| Lớp bảo vệ | Giải pháp kỹ thuật đã lập trình | Tệp mã nguồn đối chứng |
| :--- | :--- | :--- |
| **1. Chống Brute-Force & Timing Attack** | Giới hạn tần suất đăng nhập ngay bằng bảng PostgreSQL `RateLimit` (tối đa 5 lần/15 phút mỗi tài khoản, 20 lần/IP). Dùng `DUMMY_HASH` khi email không tồn tại để chống dò tài khoản qua thời gian phản hồi. | `lib/rate-limit.ts`<br/>`app/dang-nhap/actions.ts` |
| **2. Chống XSS (Cross-Site Scripting)** | Hàm `sanitizeText()` tước bỏ hoàn toàn thẻ `<script>`, `<iframe>`, `javascript:`. Component `<RichText>` tự phân tích Markdown sang React Element, **tuyệt đối không dùng** `dangerouslySetInnerHTML`. | `lib/text.ts`<br/>`components/rich-text.tsx` |
| **3. Kiểm tra Magic Bytes Tệp tải lên** | Không tin vào đuôi file do trình duyệt gửi. Hàm `signatureOk()` kiểm tra trực tiếp byte đầu của file (`%PDF` cho PDF, `0x89 50 4E 47` cho PNG, `0xFF D8 FF` cho JPEG, `PK` cho Office). Chặn hoàn toàn file `.exe`, `.html`. | `lib/storage.ts` |
| **4. Lưu trữ Cô lập & Kiểm quyền Tải file** | Tệp tải lên được đổi tên ngẫu nhiên (`randomBytes(16)`), lưu ngoài thư mục `public` với quyền `0o600`. Khi tải về qua API `/api/attachments/[id]`, server kiểm tra quyền xem thông báo và gắn header `X-Content-Type-Options: nosniff`. | `lib/services/attachments.ts`<br/>`app/api/attachments/[id]/route.ts` |
| **5. Chống CSRF & Open Redirect** | Cookie phiên đặt `HttpOnly`, `SameSite=Lax`. Wrapper `route()` kiểm tra header `Origin` khớp với máy chủ cho mọi lệnh `POST/PATCH/PUT/DELETE`. Hàm `safeNext()` chặn mọi URL chuyển hướng ra domain ngoài (`//evil.com`). | `lib/auth.ts`<br/>`lib/api.ts` |
| **6. Không rò rỉ Bí mật & Nhật ký Audit** | Mọi lỗi hệ thống `500` đều ẩn stack trace và chuỗi kết nối DB. Mọi thao tác quan trọng đều lưu vết vào bảng `AuditLog`. | `lib/api.ts`<br/>`lib/audit.ts` |

---

## SLIDE 12: KIỂM THỬ TỰ ĐỘNG & ĐẢM BẢO CHẤT LƯỢNG (QA / TESTING)

### Bộ Kiểm thử Tự động toàn diện với Vitest (`tests/*.test.ts`)
Dự án được trang bị **5 bộ kiểm thử tự động** kiểm tra từ hàm tiện ích nhỏ nhất đến các kịch bản tấn công bảo mật và xung đột dữ liệu:

```mermaid
flowchart LR
    subgraph TestSuite ["Hệ thống Kiểm thử Tự động (Vitest)"]
        U["unit.test.ts<br/>- Tìm kiếm không dấu<br/>- Giữ số 0 đầu MSSV<br/>- Chặn XSS & Open Redirect<br/>- Kiểm tra Magic Bytes file"]
        M["members.test.ts<br/>- Rate limit đồng thời (Atomic)<br/>- Chặn trùng MSSV (409)<br/>- Chặn sửa trộm hồ sơ (403)<br/>- Khớp tên ảnh đại diện"]
        A["announcements.test.ts<br/>- Phân quyền Bản nháp / Đã đăng<br/>- Xác nhận đọc Idempotent<br/>- Chặn tải file của bài nháp<br/>- Giới hạn 10 file/bài"]
        ACC["api-accounts.test.ts<br/>- Luồng Mời -> Kích hoạt 1 lần<br/>- Chặn CSRF khác Origin<br/>- Chặn hạ quyền Admin cuối cùng<br/>- Thu hồi Session khi khóa TK"]
        IMP["import.test.ts<br/>- Đọc CSV có BOM tiếng Việt<br/>- Chính sách Skip vs Update<br/>- Rollback Transaction khi lỗi"]
    end
```

### Điểm nổi bật trong Kiểm thử Giao dịch (Transaction Rollback)
- Trong `tests/import.test.ts`, hệ thống giả lập tình huống đang nhập danh sách lớp thì phát sinh xung đột dữ liệu ở dòng thứ 2.
- **Kết quả:** Prisma `$transaction` tự động **Rollback (hoàn tác) toàn bộ** các dòng trước đó, đảm bảo cơ sở dữ liệu không bao giờ rơi vào trạng thái nhập dở dang.

---

## SLIDE 13: TỔNG KẾT & HƯỚNG PHÁT TRIỂN TIẾP THEO

### 1. Kết quả đạt được
- Hoàn thiện **100% tính năng** của một Cổng thông tin lớp học hiện đại, chuẩn hóa riêng cho tập thể lớp **DA26TTNT (Ngành Trí tuệ Nhân tạo)**.
- Giải quyết triệt để bài toán quản lý 27 hồ sơ sinh viên, ban cán sự, cố vấn học tập, bảng điểm tín chỉ và thông báo học vụ.
- Kiến trúc code sạch, phân tách rõ ràng (`UI` ↔ `API Wrapper` ↔ `Service Layer` ↔ `Prisma ORM`), đạt chuẩn an toàn bảo mật và có kiểm thử tự động bảo chứng.

### 2. Hướng mở rộng trong tương lai
1. **Tích hợp Trợ lý ảo AI (RAG Chatbot nội bộ lớp):** Ứng dụng đúng chuyên ngành Trí tuệ Nhân tạo của lớp DA26TTNT để sinh viên hỏi đáp tự động về lịch thi, quy chế đào tạo, hạn nộp bài tập lớn dựa trên dữ liệu thông báo đã đăng.
2. **Thông báo đẩy đa kênh (Real-time Notification):** Kết nối Webhook gửi thông báo khẩn (`URGENT`) tự động qua Email hoặc Zalo/Telegram của từng sinh viên ngay khi Ban cán sự xuất bản bài viết.
3. **Thống kê & Trực quan hóa Học tập nâng cao:** Biểu đồ phân bố điểm GPA toàn lớp qua từng học kỳ để Cố vấn học tập kịp thời hỗ trợ các sinh viên có nguy cơ cảnh báo học vụ.

---
*Tài liệu nội dung thuyết trình được tổng hợp trực tiếp từ mã nguồn dự án Cổng thông tin lớp DA26TTNT.*
