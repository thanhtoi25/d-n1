import { existsSync, readdirSync, readFileSync } from "fs";
import path from "path";
import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { storage } from "../lib/storage";
import { normalizeSearch } from "../lib/text";
import { slugify } from "../lib/text";

const prisma = new PrismaClient();

const STUDENTS: { studentCode: string; fullName: string; publicEmail: string; birthDate: string; residence: string; attendanceScore: number; rewardScore: number }[] = [
  { studentCode: "119526003", fullName: "Nguyễn Thành Đồng", publicEmail: "119526003@st.tvu.edu.vn", birthDate: "10/11/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526004", fullName: "Nguyễn Hoàng Hải", publicEmail: "119526004@st.tvu.edu.vn", birthDate: "30/04/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526005", fullName: "Lê Nhựt Huy", publicEmail: "119526005@st.tvu.edu.vn", birthDate: "09/09/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526006", fullName: "Trần Đăng Khôi", publicEmail: "119526006@st.tvu.edu.vn", birthDate: "30/07/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526007", fullName: "Nguyễn Sơn Kiện", publicEmail: "119526007@st.tvu.edu.vn", birthDate: "13/03/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526008", fullName: "Lâm Tuấn Kiệt", publicEmail: "119526008@st.tvu.edu.vn", birthDate: "24/12/2008", residence: "Ngoại trú", attendanceScore: 10, rewardScore: 9.5 },
  { studentCode: "119526009", fullName: "Nguyễn Thành Lợi", publicEmail: "119526009@st.tvu.edu.vn", birthDate: "26/03/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526010", fullName: "Lâm Minh", publicEmail: "119526010@st.tvu.edu.vn", birthDate: "07/11/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526011", fullName: "Nguyễn Trí Nguyên", publicEmail: "119526011@st.tvu.edu.vn", birthDate: "05/08/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526012", fullName: "Trần Hoàng Nhân", publicEmail: "119526012@st.tvu.edu.vn", birthDate: "21/03/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526013", fullName: "Huỳnh Minh Nhựt", publicEmail: "119526013@st.tvu.edu.vn", birthDate: "13/08/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526014", fullName: "Lý Thiên Phú", publicEmail: "119526014@st.tvu.edu.vn", birthDate: "15/08/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526015", fullName: "Mai Nguyễn Hữu Phước", publicEmail: "119526015@st.tvu.edu.vn", birthDate: "22/06/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526017", fullName: "Lê Thành Thái", publicEmail: "119526017@st.tvu.edu.vn", birthDate: "20/01/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526018", fullName: "Võ Linh Thắng", publicEmail: "119526018@st.tvu.edu.vn", birthDate: "13/08/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526020", fullName: "Diêu Bảo Thy", publicEmail: "119526020@st.tvu.edu.vn", birthDate: "01/08/2008", residence: "Ngoại trú", attendanceScore: 10, rewardScore: 9.5 },
  { studentCode: "119526021", fullName: "Mai Nhật Tiến", publicEmail: "119526021@st.tvu.edu.vn", birthDate: "06/01/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526022", fullName: "Trịnh Huy Tấn", publicEmail: "119526022@st.tvu.edu.vn", birthDate: "12/11/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526031", fullName: "Thạch Hoài Anh", publicEmail: "119526031@st.tvu.edu.vn", birthDate: "23/07/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526032", fullName: "Nguyễn Quốc Dũng", publicEmail: "119526032@st.tvu.edu.vn", birthDate: "02/09/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526034", fullName: "Nguyễn Duy Khang", publicEmail: "119526034@st.tvu.edu.vn", birthDate: "23/10/2004", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526036", fullName: "Nguyễn Trí Hoàn Phúc", publicEmail: "119526036@st.tvu.edu.vn", birthDate: "09/11/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526038", fullName: "Thạch Ngọc Tiến", publicEmail: "119526038@st.tvu.edu.vn", birthDate: "24/02/2006", residence: "Ngoại trú", attendanceScore: 10, rewardScore: 10 },
  { studentCode: "119526039", fullName: "Đặng Thành Tới", publicEmail: "119526039@st.tvu.edu.vn", birthDate: "25/07/2005", residence: "Ngoại trú", attendanceScore: 10, rewardScore: 10 },
  { studentCode: "119526041", fullName: "Nguyễn Bùi Anh Tú", publicEmail: "119526041@st.tvu.edu.vn", birthDate: "23/01/2008", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526042", fullName: "Trương Văn Tý", publicEmail: "119526042@st.tvu.edu.vn", birthDate: "04/04/2005", residence: "Ngoại trú", attendanceScore: 9.5, rewardScore: 8.5 },
  { studentCode: "119526044", fullName: "Trần Thị Tường Vy", publicEmail: "119526044@st.tvu.edu.vn", birthDate: "05/05/2008", residence: "Ngoại trú", attendanceScore: 10, rewardScore: 9.5 },
];

async function main() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase() || "admin@da26ttnt.local";
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD || "Da26TTNT-Local-Admin-3mK7pQ9v";
  const adminHash = await hash(password, 12);

  const admin = await prisma.user.upsert({
    where: { email },
    update: { passwordHash: adminHash, role: "ADMIN", status: "ACTIVE" },
    create: {
      email,
      displayName: "Quản trị viên",
      passwordHash: adminHash,
      role: "ADMIN",
      status: "ACTIVE",
    },
  });
  console.log(`Đã bảo đảm tài khoản quản trị: ${email}`);

  // 1. Khởi tạo 27 thành viên lớp DA26TTNT
  const memberByCode = new Map<string, { id: string; studentCode: string; fullName: string }>();
  for (const s of STUDENTS) {
    const gender = s.fullName.includes("Vy") || s.fullName.includes("Thy") ? "Nữ" : "Nam";
    const m = await prisma.member.upsert({
      where: { studentCode: s.studentCode },
      update: {
        fullName: s.fullName,
        searchName: normalizeSearch(s.fullName),
        gender,
        publicEmail: s.publicEmail,
        birthDate: s.birthDate,
        residence: s.residence,
        attendanceScore: s.attendanceScore,
        rewardScore: s.rewardScore,
      },
      create: {
        studentCode: s.studentCode,
        fullName: s.fullName,
        searchName: normalizeSearch(s.fullName),
        gender,
        publicEmail: s.publicEmail,
        birthDate: s.birthDate,
        residence: s.residence,
        attendanceScore: s.attendanceScore,
        rewardScore: s.rewardScore,
      },
    });
    memberByCode.set(s.studentCode, { id: m.id, studentCode: s.studentCode, fullName: s.fullName });
  }
  console.log(`Đã đồng bộ ${memberByCode.size} sinh viên lớp DA26TTNT.`);

  // 2. Gán ảnh đại diện từ thư mục ../hình (nếu có)
  const hinhDir = path.resolve(process.cwd(), "../hình");
  if (existsSync(hinhDir)) {
    const files = readdirSync(hinhDir);
    let matchedCount = 0;
    for (const file of files) {
      const ext = file.split(".").pop()?.toLowerCase() ?? "";
      if (!/^(png|jpg|jpeg)$/.test(ext)) continue;
      const code = file.slice(0, file.lastIndexOf(".")).trim();
      const member = memberByCode.get(code);
      if (!member) continue;
      const buf = readFileSync(path.join(hinhDir, file));
      // Bỏ qua nếu là định dạng HEIC chưa chuyển đổi để không gây lỗi hiển thị ảnh vỡ
      if (buf.length >= 12 && buf.subarray(4, 12).toString("ascii") === "ftypheic") continue;
      await storage.put(`avatars/${member.id}.${ext}`, buf);
      const avatarUrl = `/api/members/${member.id}/avatar?ext=${ext}&v=${Date.now()}`;
      await prisma.member.update({ where: { id: member.id }, data: { avatarUrl } });
      matchedCount++;
    }
    console.log(`Đã tự động gán ${matchedCount} ảnh đại diện từ thư mục ../hình.`);
  }

  // 3. Liên kết tài khoản theo 3 cấp phân quyền (ADMIN, CLASS_OFFICER, MEMBER)
  const demoPassHash = await hash("12345678", 12);

  // 3.1. ADMIN gắn với Đặng Thành Tới (119526039)
  const toiMember = memberByCode.get("119526039");
  if (toiMember) {
    const toiUser = await prisma.user.upsert({
      where: { email: "119526039@st.tvu.edu.vn" },
      update: { displayName: "Đặng Thành Tới", role: "ADMIN", status: "ACTIVE", passwordHash: adminHash },
      create: {
        email: "119526039@st.tvu.edu.vn",
        displayName: "Đặng Thành Tới",
        role: "ADMIN",
        status: "ACTIVE",
        passwordHash: adminHash,
      },
    });
    await prisma.member.update({
      where: { id: toiMember.id },
      data: { userId: toiUser.id },
    });
  }

  // 3.2. CLASS_OFFICER (Ban cán sự) gắn với Lớp trưởng Thạch Ngọc Tiến (119526038)
  const tienMember = memberByCode.get("119526038");
  const bcsUser = await prisma.user.upsert({
    where: { email: "119526038@st.tvu.edu.vn" },
    update: { displayName: "Thạch Ngọc Tiến (Ban cán sự)", role: "CLASS_OFFICER", status: "ACTIVE", passwordHash: demoPassHash },
    create: {
      email: "119526038@st.tvu.edu.vn",
      displayName: "Thạch Ngọc Tiến (Ban cán sự)",
      role: "CLASS_OFFICER",
      status: "ACTIVE",
      passwordHash: demoPassHash,
    },
  });
  if (tienMember) {
    await prisma.member.update({
      where: { id: tienMember.id },
      data: { userId: bcsUser.id },
    });
  }

  // 3.3. MEMBER (Thành viên lớp) gắn với Nguyễn Thành Đồng (119526003)
  const dongMember = memberByCode.get("119526003");
  const memUser = await prisma.user.upsert({
    where: { email: "119526003@st.tvu.edu.vn" },
    update: { displayName: "Nguyễn Thành Đồng (Thành viên)", role: "MEMBER", status: "ACTIVE", passwordHash: demoPassHash },
    create: {
      email: "119526003@st.tvu.edu.vn",
      displayName: "Nguyễn Thành Đồng (Thành viên)",
      role: "MEMBER",
      status: "ACTIVE",
      passwordHash: demoPassHash,
    },
  });
  if (dongMember) {
    await prisma.member.update({
      where: { id: dongMember.id },
      data: { userId: memUser.id },
    });
  }
  console.log("Đã tạo tài khoản Ban cán sự (119526038@st.tvu.edu.vn) và Thành viên (119526003@st.tvu.edu.vn).");

  // 4. Khởi tạo Ban Cán Sự Lớp DA26TTNT (4 vị trí chính thức)
  const officers = [
    {
      code: "119526008",
      title: "Lớp phó học tập",
      duties: "Quản lý học vụ, theo dõi điểm danh và tổng hợp bài tập lớn các học phần chuyên ngành.",
      publicEmail: "lamtuankiet910@gmail.com",
    },
    {
      code: "119526020",
      title: "Lớp phó phong trào",
      duties: "Điều phối hoạt động văn thể mỹ, phong trào sinh viên và sự kiện tập thể lớp.",
      publicEmail: "119526020@st.tvu.edu.vn",
    },
    {
      code: "119526038",
      title: "Lớp trưởng",
      duties: "Điều hành chung toàn bộ hoạt động lớp, đầu mối liên hệ với Cố vấn học tập và Khoa CNTT.",
      publicEmail: "119526038@st.tvu.edu.vn",
    },
    {
      code: "119526039",
      title: "Bí thư Chi đoàn",
      duties: "Phụ trách công tác Đoàn - Hội, rèn luyện đoàn viên và truyền thông nội bộ lớp DA26TTNT.",
      publicEmail: "119526039@st.tvu.edu.vn",
    },
  ];
  for (const o of officers) {
    const m = memberByCode.get(o.code);
    if (!m) continue;
    await prisma.classPosition.upsert({
      where: { memberId_title: { memberId: m.id, title: o.title } },
      update: { duties: o.duties, publicEmail: o.publicEmail },
      create: { memberId: m.id, title: o.title, duties: o.duties, publicEmail: o.publicEmail },
    });
  }
  console.log("Đã đồng bộ 04 chức vụ Ban cán sự lớp.");

  // 5. Khởi tạo hồ sơ Cố vấn học tập
  const existingAdvisor = await prisma.advisor.findFirst();
  const advisorData = {
    fullName: "Thầy Võ Thành C",
    title: "Giảng viên - Cố vấn học tập",
    department: "Trường Kỹ thuật & Công nghệ",
    introduction:
      "Trực tiếp giám sát quy chế học vụ, định hướng nghiên cứu thuật toán Deep Learning, Data Science và đại diện ký xác nhận hồ sơ học tập cho sinh viên lớp DA26TTNT.",
    avatarUrl: "/images/advisor-default.jpg",
    publicEmail: "vothanhc@da26ttnt.edu.vn",
    publicPhone: "0294 3855 246",
    officeHours: "Chiều Thứ 3 & Thứ 5 (14:00 - 16:30)",
  };
  if (existingAdvisor) {
    await prisma.advisor.update({ where: { id: existingAdvisor.id }, data: advisorData });
  } else {
    await prisma.advisor.create({ data: advisorData });
  }

  // 6. Khởi tạo 4 thông báo học vụ mẫu nếu chưa có thông báo nào
  const annCount = await prisma.announcement.count();
  if (annCount === 0) {
    const sampleNotices = [
      {
        title: 'Thông báo nộp bài tập lớn và ghi điểm quá trình học phần "Nhập môn ngành Trí tuệ nhân tạo (220284) - 2 tín chỉ"',
        summary:
          "Yêu cầu tất cả 27 sinh viên nộp báo cáo nhóm đợt 1 và link mã nguồn GitHub trước 23:59 ngày 25/09/2026. Bảng điểm danh và điểm cộng quá trình sẽ được tổng hợp chính thức trên cổng để phản hồi trước khi gửi về Khoa.",
        content:
          "# Yêu cầu nộp bài tập lớn học phần 220284\n\n- Tất cả 27 sinh viên hoàn thành báo cáo nhóm và đẩy mã nguồn lên GitHub Repository đúng cấu trúc quy định.\n- Ban cán sự lớp tổng hợp bảng điểm quá trình và điểm chuyên cần trước hạn chót.\n- Mọi thắc mắc về kỹ thuật liên hệ Lớp trưởng hoặc Bí thư Chi đoàn.",
        category: "Học tập & Lịch thi",
        importance: "IMPORTANT" as const,
        pinned: true,
        isPublic: true,
        publishedAt: new Date("2026-09-11T08:00:00+07:00"),
        deadline: new Date("2026-12-25T23:59:00+07:00"),
      },
      {
        title: "Lịch sinh hoạt lớp định kỳ tháng 09/2026",
        summary: "Họp lớp đầu năm học mới, bầu Ban cán sự nhiệm kỳ 2026 - 2027 và phổ biến quy chế đào tạo tín chỉ.",
        content:
          "Toàn thể sinh viên lớp DA26TTNT có mặt đúng giờ tại phòng học chuyên đề Khoa Công nghệ Thông tin để tham dự buổi sinh hoạt lớp định kỳ cùng Thầy Cố vấn học tập.",
        category: "Lịch sinh hoạt",
        importance: "NORMAL" as const,
        pinned: false,
        isPublic: true,
        publishedAt: new Date("2026-09-15T09:30:00+07:00"),
        deadline: new Date("2026-12-15T14:00:00+07:00"),
      },
      {
        title: "Đăng ký tham gia nhóm đề tài học thuật AI Hackathon 2026",
        summary: "Phát động cuộc thi lập trình ứng dụng Trí tuệ Nhân tạo dành cho tân sinh viên K26.",
        content:
          "Khuyến khích các bạn sinh viên lớp DA26TTNT lập nhóm từ 3-4 thành viên đăng ký đề tài tham gia vòng sơ loại AI Hackathon cấp Khoa.",
        category: "Học tập & Lịch thi",
        importance: "IMPORTANT" as const,
        pinned: false,
        isPublic: true,
        publishedAt: new Date("2026-09-18T10:00:00+07:00"),
        deadline: new Date("2026-12-20T17:00:00+07:00"),
      },
      {
        title: "Kế hoạch phong trào văn thể mỹ chào tân sinh viên DA26TTNT",
        summary: "Đăng ký các tiết mục văn nghệ và hội thao truyền thống chào đón tân sinh viên Khoa CNTT.",
        content:
          "Ban chấp hành Chi đoàn và Lớp phó phong trào tiếp nhận danh sách đăng ký tham gia các môn thi đấu thể thao và tiết mục văn nghệ của lớp DA26TTNT.",
        category: "Hoạt động phong trào",
        importance: "NORMAL" as const,
        pinned: false,
        isPublic: true,
        publishedAt: new Date("2026-09-20T14:00:00+07:00"),
        deadline: null,
      },
    ];

    for (const n of sampleNotices) {
      await prisma.announcement.create({
        data: {
          ...n,
          slug: slugify(n.title),
          status: "PUBLISHED",
          authorId: admin.id,
        },
      });
    }
    console.log("Đã khởi tạo 04 thông báo học vụ chính thức.");
  }
}

main().finally(() => prisma.$disconnect());
