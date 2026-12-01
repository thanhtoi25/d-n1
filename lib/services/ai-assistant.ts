import { readFileSync } from "fs";
import path from "path";
import * as XLSX from "xlsx";
import { z } from "zod";
import type { AiTopic } from "@prisma/client";
import defaultScheduleData from "@/data/du-lieu-lich-hoc-lich-thi.json";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth";
import { HttpError } from "@/lib/api";
import { summarize } from "@/lib/grades";
import { decodeTvuRoom, type TvuCachedData } from "@/lib/services/tvu-portal";
import { normalizeStudentCode, sanitizeText } from "@/lib/text";
import { formatDate, removeVietnameseTones } from "@/lib/utils";

export const AI_TOPICS: { value: AiTopic; label: string }[] = [
  { value: "SCHEDULE", label: "Lịch học / Thời khóa biểu" },
  { value: "EXAM", label: "Lịch thi / Kiểm tra" },
  { value: "ACADEMIC", label: "Quy chế & Học vụ" },
  { value: "FAQ", label: "Hướng dẫn & Sơ đồ phòng học" },
];

export const TOPIC_LABEL: Record<AiTopic, string> = {
  SCHEDULE: "Lịch học",
  EXAM: "Lịch thi",
  ACADEMIC: "Quy chế & Học vụ",
  FAQ: "Hướng dẫn",
};

export const aiKnowledgeInput = z.object({
  topic: z.enum(["SCHEDULE", "EXAM", "ACADEMIC", "FAQ"]).default("FAQ"),
  title: z.string().trim().min(2, "Tiêu đề tối thiểu 2 ký tự.").max(200).transform(sanitizeText),
  content: z.string().trim().min(2, "Nội dung tối thiểu 2 ký tự.").max(8000).transform(sanitizeText),
  active: z.boolean().default(true),
});

export const aiKnowledgeUpdate = aiKnowledgeInput.partial();

export const scheduleInput = z.object({
  studentCode: z.string().trim().max(30).optional().nullable().transform((v) => normalizeStudentCode(v)),
  subjectCode: z.string().trim().max(30).optional().nullable().transform((v) => (v ? sanitizeText(v) : null)),
  groupCode: z.string().trim().max(20).optional().nullable().transform((v) => (v ? sanitizeText(v) : null)),
  subjectName: z.string().trim().min(2, "Tên môn học tối thiểu 2 ký tự.").max(200).transform(sanitizeText),
  dayOfWeek: z.string().trim().min(2, "Vui lòng nhập Thứ học.").max(50).transform(sanitizeText),
  timeSlot: z.string().trim().min(2, "Vui lòng nhập Tiết / Giờ học.").max(100).transform(sanitizeText),
  room: z.string().trim().min(1, "Vui lòng nhập Phòng học.").max(100).transform(sanitizeText),
  lecturer: z.string().trim().max(120).optional().nullable().transform((v) => (v ? sanitizeText(v) : null)),
  examDate: z.string().trim().max(50).optional().nullable().transform((v) => (v ? sanitizeText(v) : null)),
  examTime: z.string().trim().max(50).optional().nullable().transform((v) => (v ? sanitizeText(v) : null)),
  examRoom: z.string().trim().max(100).optional().nullable().transform((v) => (v ? sanitizeText(v) : null)),
  note: z.string().trim().max(500).optional().nullable().transform((v) => (v ? sanitizeText(v) : null)),
});

type SeedFileShape = {
  semester?: string;
  className?: string;
  schedules?: {
    studentCode?: string | null;
    subjectCode?: string | null;
    groupCode?: string | null;
    subjectName: string;
    dayOfWeek: string;
    timeSlot: string;
    room: string;
    lecturer?: string | null;
    examDate?: string | null;
    examTime?: string | null;
    examRoom?: string | null;
    note?: string | null;
  }[];
  knowledge?: {
    topic: AiTopic;
    title: string;
    content: string;
  }[];
};

function readDefaultDataFile(): SeedFileShape {
  try {
    const filePath = path.join(process.cwd(), "data", "du-lieu-lich-hoc-lich-thi.json");
    const raw = readFileSync(filePath, "utf-8");
    return JSON.parse(raw) as SeedFileShape;
  } catch {
    return defaultScheduleData as SeedFileShape;
  }
}

/** Tự động nạp dữ liệu từ file có sẵn `data/du-lieu-lich-hoc-lich-thi.json` nếu CSDL đang trống. */
export async function ensureDefaultAiData() {
  const [schedCount, knowCount] = await Promise.all([
    prisma.classSchedule.count(),
    prisma.aiKnowledge.count(),
  ]);

  if (schedCount === 0 || knowCount === 0) {
    const seed = readDefaultDataFile();
    if (schedCount === 0 && seed.schedules && seed.schedules.length > 0) {
      await prisma.classSchedule.createMany({
        data: seed.schedules.map((s) => ({
          studentCode: s.studentCode ?? null,
          subjectCode: s.subjectCode ?? null,
          groupCode: s.groupCode ?? null,
          subjectName: s.subjectName,
          dayOfWeek: s.dayOfWeek,
          timeSlot: s.timeSlot,
          room: s.room,
          lecturer: s.lecturer ?? null,
          examDate: s.examDate ?? null,
          examTime: s.examTime ?? null,
          examRoom: s.examRoom ?? null,
          note: s.note ?? null,
        })),
      });
    }
    if (knowCount === 0 && seed.knowledge && seed.knowledge.length > 0) {
      await prisma.aiKnowledge.createMany({
        data: seed.knowledge.map((k) => ({
          topic: k.topic,
          title: k.title,
          content: k.content,
          active: true,
        })),
      });
    }
  }
}

export async function reloadFromBuiltInFile(actor: SessionUser) {
  const seed = readDefaultDataFile();
  await prisma.$transaction(async (tx) => {
    await tx.classSchedule.deleteMany({});
    if (seed.schedules?.length) {
      await tx.classSchedule.createMany({
        data: seed.schedules.map((s) => ({
          studentCode: s.studentCode ?? null,
          subjectCode: s.subjectCode ?? null,
          groupCode: s.groupCode ?? null,
          subjectName: s.subjectName,
          dayOfWeek: s.dayOfWeek,
          timeSlot: s.timeSlot,
          room: s.room,
          lecturer: s.lecturer ?? null,
          examDate: s.examDate ?? null,
          examTime: s.examTime ?? null,
          examRoom: s.examRoom ?? null,
          note: s.note ?? null,
        })),
      });
    }
  });
  await ensureDefaultAiData();
  await audit(actor.id, "SCHEDULE_RELOAD_FILE", "ClassSchedule", undefined, { count: seed.schedules?.length ?? 0 });
  return { imported: seed.schedules?.length ?? 0 };
}

function dayOrder(day: string) {
  const d = removeVietnameseTones(day);
  if (d.includes("thu 2") || d.includes("thu hai")) return 2;
  if (d.includes("thu 3") || d.includes("thu ba")) return 3;
  if (d.includes("thu 4") || d.includes("thu tu")) return 4;
  if (d.includes("thu 5") || d.includes("thu nam")) return 5;
  if (d.includes("thu 6") || d.includes("thu sau")) return 6;
  if (d.includes("thu 7") || d.includes("thu bay")) return 7;
  if (d.includes("chu nhat") || d.includes("cn")) return 8;
  return 9;
}

/** Lấy danh sách lịch học, phòng học & lịch thi áp dụng cho một sinh viên cụ thể (gồm lịch chung cả lớp + lịch riêng theo MSSV). */
export async function getSchedulesForStudent(studentCode: string | null) {
  await ensureDefaultAiData();
  const rows = await prisma.classSchedule.findMany({
    where: studentCode
      ? { OR: [{ studentCode: null }, { studentCode }] }
      : { studentCode: null },
  });
  return rows.sort((a, b) => dayOrder(a.dayOfWeek) - dayOrder(b.dayOfWeek) || a.timeSlot.localeCompare(b.timeSlot));
}

export async function listAllSchedules() {
  await ensureDefaultAiData();
  const rows = await prisma.classSchedule.findMany();
  return rows.sort((a, b) => dayOrder(a.dayOfWeek) - dayOrder(b.dayOfWeek) || (a.studentCode ?? "").localeCompare(b.studentCode ?? ""));
}

export async function createScheduleItem(data: z.infer<typeof scheduleInput>, actor: SessionUser) {
  const item = await prisma.classSchedule.create({ data });
  await audit(actor.id, "SCHEDULE_CREATE", "ClassSchedule", item.id, { subjectName: item.subjectName, room: item.room });
  return item;
}

export async function deleteScheduleItem(id: string, actor: SessionUser) {
  await prisma.classSchedule.delete({ where: { id } });
  await audit(actor.id, "SCHEDULE_DELETE", "ClassSchedule", id);
}

/** Quản trị viên tải lên file dữ liệu Lịch học & Lịch thi (.xlsx, .xls, .csv hoặc .json). */
export async function importScheduleFromFile(file: File, replaceAll: boolean, actor: SessionUser) {
  if (file.size === 0) throw new HttpError(400, "Tệp rỗng.");
  if (file.size > 5 * 1024 * 1024) throw new HttpError(413, "Tệp vượt quá 5 MB.");

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const buf = Buffer.from(await file.arrayBuffer());
  const parsedRows: z.infer<typeof scheduleInput>[] = [];

  if (ext === "json") {
    let json: SeedFileShape | NonNullable<SeedFileShape["schedules"]>;
    try {
      json = JSON.parse(buf.toString("utf-8"));
    } catch {
      throw new HttpError(422, "Tệp JSON không hợp lệ.");
    }
    const arr = Array.isArray(json) ? json : (json.schedules ?? []);
    for (const item of arr) {
      const p = scheduleInput.safeParse(item);
      if (p.success) parsedRows.push(p.data);
    }
  } else if (["xlsx", "xls", "csv"].includes(ext)) {
    const wb =
      ext === "csv"
        ? XLSX.read(new TextDecoder("utf-8").decode(buf).replace(/^\uFEFF/, ""), { type: "string", raw: true })
        : XLSX.read(buf, { type: "buffer" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    if (!ws) throw new HttpError(400, "Không tìm thấy sheet dữ liệu.");
    const grid = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "", raw: false });
    const headers = (grid[0] ?? []).map((h) => removeVietnameseTones(String(h ?? "")).trim());

    const colIdx = (patterns: string[]) => headers.findIndex((h) => patterns.some((p) => h.includes(p)));
    const idxStudent = colIdx(["mssv", "ma sv", "ma sinh vien"]);
    const idxCode = colIdx(["ma mh", "ma mon", "ma hoc phan"]);
    const idxGroup = colIdx(["nhom"]);
    const idxSubject = colIdx(["ten mon", "mon hoc", "hoc phan"]);
    const idxDay = colIdx(["thu", "ngay hoc"]);
    const idxTime = colIdx(["tiet", "gio hoc", "khung gio", "ca hoc"]);
    const idxRoom = colIdx(["phong hoc", "phong"]);
    const idxLecturer = colIdx(["giang vien", "gv"]);
    const idxExamDate = colIdx(["ngay thi"]);
    const idxExamTime = colIdx(["gio thi", "ca thi"]);
    const idxExamRoom = colIdx(["phong thi"]);
    const idxNote = colIdx(["ghi chu", "luu y"]);

    if (idxSubject < 0 || idxDay < 0 || idxRoom < 0) {
      throw new HttpError(422, "File Excel/CSV cần có ít nhất các cột: Tên môn học, Thứ, Tiết/Giờ học, Phòng học.");
    }

    for (const row of grid.slice(1)) {
      const get = (idx: number) => (idx >= 0 ? String(row[idx] ?? "").trim() : "");
      const subjectName = get(idxSubject);
      if (!subjectName) continue;
      const p = scheduleInput.safeParse({
        studentCode: get(idxStudent) || null,
        subjectCode: get(idxCode) || null,
        groupCode: get(idxGroup) || null,
        subjectName,
        dayOfWeek: get(idxDay) || "Chưa xếp thứ",
        timeSlot: get(idxTime) || "Theo thông báo",
        room: get(idxRoom) || "Chưa xếp phòng",
        lecturer: get(idxLecturer) || null,
        examDate: get(idxExamDate) || null,
        examTime: get(idxExamTime) || null,
        examRoom: get(idxExamRoom) || null,
        note: get(idxNote) || null,
      });
      if (p.success) parsedRows.push(p.data);
    }
  } else {
    throw new HttpError(415, "Chỉ hỗ trợ tệp .xlsx, .xls, .csv hoặc .json.");
  }

  if (parsedRows.length === 0) {
    throw new HttpError(422, "Không tìm thấy dòng lịch học hợp lệ nào trong tệp.");
  }

  await prisma.$transaction(async (tx) => {
    if (replaceAll) await tx.classSchedule.deleteMany({});
    await tx.classSchedule.createMany({ data: parsedRows });
  });

  await audit(actor.id, "SCHEDULE_IMPORT_FILE", "ClassSchedule", undefined, {
    fileName: file.name,
    imported: parsedRows.length,
    replaceAll,
  });

  return { imported: parsedRows.length };
}

export async function listAiKnowledge(onlyActive = false) {
  await ensureDefaultAiData();
  return prisma.aiKnowledge.findMany({
    where: onlyActive ? { active: true } : {},
    orderBy: [{ topic: "asc" }, { updatedAt: "desc" }],
  });
}

export async function createAiKnowledge(data: z.infer<typeof aiKnowledgeInput>, actor: SessionUser) {
  const item = await prisma.aiKnowledge.create({ data });
  await audit(actor.id, "AI_KNOWLEDGE_CREATE", "AiKnowledge", item.id, { topic: item.topic, title: item.title });
  return item;
}

export async function updateAiKnowledge(id: string, data: z.infer<typeof aiKnowledgeUpdate>, actor: SessionUser) {
  const item = await prisma.aiKnowledge.update({ where: { id }, data });
  await audit(actor.id, "AI_KNOWLEDGE_UPDATE", "AiKnowledge", item.id, { fields: Object.keys(data) });
  return item;
}

export async function deleteAiKnowledge(id: string, actor: SessionUser) {
  await prisma.aiKnowledge.delete({ where: { id } });
  await audit(actor.id, "AI_KNOWLEDGE_DELETE", "AiKnowledge", id);
}

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type ChatResponse = {
  reply: string;
  mode: "gemini" | "llm-agent" | "database-rag";
  navigateTo?: string;
  actionLabel?: string;
  autoNavigate?: boolean;
  requestTvuAuth?: boolean;
  defaultTvuUser?: string;
};

/** Gọi AI Agent xử lý ngôn ngữ tự nhiên có giới hạn thời gian 6 giây để không bao giờ bị đơ trên Vercel. */
async function callNaturalLanguageAgent(
  systemContext: string,
  history: ChatMessage[],
  question: string,
): Promise<{ text: string; mode: "gemini" | "llm-agent" } | null> {
  const fetchWithTimeout = async (url: string, init: RequestInit, ms = 6_000) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  };

  // 1. Google Gemini (Miễn phí qua GEMINI_API_KEY — ưu tiên gemini-flash-lite-latest siêu nhanh ~1s, dự phòng gemini-3-flash-preview)
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    const geminiModels = ["gemini-flash-lite-latest", "gemini-3-flash-preview"];
    const contents = [
      ...history.slice(-6).map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      { role: "user", parts: [{ text: question }] },
    ];
    for (const modelName of geminiModels) {
      try {
        const res = await fetchWithTimeout(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemContext }] },
              contents,
              generationConfig: { temperature: 0.35, maxOutputTokens: 700 },
            }),
          },
          4_500,
        );
        if (res.ok) {
          const json = await res.json();
          const text = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("").trim();
          if (text) return { text, mode: "gemini" };
        }
      } catch {
        // Thử model dự phòng tiếp theo
      }
    }
  }

  // 2. Groq (Llama 3.3 70B miễn phí) / Vercel AI Gateway / OpenAI-compatible
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const gatewayKey = process.env.AI_GATEWAY_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  const endpoint = groqKey
    ? "https://api.groq.com/openai/v1/chat/completions"
    : gatewayKey
      ? "https://ai-gateway.vercel.sh/v1/chat/completions"
      : openaiKey
        ? "https://api.openai.com/v1/chat/completions"
        : null;
  const apiKey = groqKey || gatewayKey || openaiKey;
  const model = groqKey
    ? "llama-3.3-70b-versatile"
    : gatewayKey
      ? "google/gemini-2.5-flash"
      : "gpt-4o-mini";

  if (endpoint && apiKey) {
    try {
      const messages = [
        { role: "system", content: systemContext },
        ...history.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        { role: "user", content: question },
      ];
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model, messages, temperature: 0.25, max_tokens: 900 }),
      });
      if (res.ok) {
        const json = await res.json();
        const text = json?.choices?.[0]?.message?.content?.trim();
        if (text) return { text, mode: "llm-agent" };
      }
    } catch {
      // Fallback sang bộ xử lý nội bộ
    }
  }

  return null;
}

function scoreMatch(text: string, queryWords: string[]) {
  const norm = removeVietnameseTones(text);
  let score = 0;
  for (const w of queryWords) {
    if (w.length < 2) continue;
    if (norm.includes(w)) score += w.length >= 4 ? 3 : 1;
  }
  return score;
}

function getVietnamDateParts(offsetDays = 0) {
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000 + offsetDays * 24 * 60 * 60 * 1000);
  const day = vnNow.getUTCDate();
  const month = vnNow.getUTCMonth() + 1;
  const year = vnNow.getUTCFullYear();
  const dow = vnNow.getUTCDay(); // 0 = CN, 1 = T2 ... 6 = T7
  const thuName = dow === 0 ? "Chủ nhật" : `Thứ ${dow + 1}`;
  const thuNorm = dow === 0 ? "chu nhat" : `thu ${dow + 1}`;
  const dmy = `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
  return { thuName, thuNorm, dmy, label: `${thuName} (${dmy})` };
}

export async function answerChatQuestion(
  rawQuestion: string,
  history: ChatMessage[],
  viewer: SessionUser,
): Promise<ChatResponse> {
  const question = rawQuestion.trim();
  await ensureDefaultAiData();

  const now = new Date();
  const [knowledge, allSchedules, announcements, advisor, positions, members, linkedProfile, savedTvu] = await Promise.all([
    prisma.aiKnowledge.findMany({
      where: { active: true },
      orderBy: [{ topic: "asc" }, { updatedAt: "desc" }],
    }),
    prisma.classSchedule.findMany(),
    prisma.announcement.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
      take: 15,
      select: {
        id: true,
        title: true,
        summary: true,
        content: true,
        category: true,
        importance: true,
        pinned: true,
        deadline: true,
        publishedAt: true,
      },
    }),
    prisma.advisor.findFirst(),
    prisma.classPosition.findMany({
      include: { member: { select: { id: true, fullName: true, studentCode: true, publicEmail: true } } },
      orderBy: { title: "asc" },
    }),
    prisma.member.findMany({
      include: { grades: { orderBy: { subjectCode: "asc" } }, positions: true },
      orderBy: { studentCode: "asc" },
    }),
    prisma.member.findUnique({
      where: { userId: viewer.id },
      include: { grades: { orderBy: { subjectCode: "asc" } }, positions: true },
    }),
    prisma.tvuAccount.findUnique({
      where: { userId: viewer.id },
      select: { tvuUsername: true, studentName: true, semesterLabel: true, cachedData: true, lastSyncedAt: true },
    }),
  ]);

  const tvuCache = (savedTvu?.cachedData as unknown as TvuCachedData | null) ?? null;

  // Nếu user chưa nối userId trực tiếp nhưng trùng email công khai, tự động nhận diện hồ sơ sinh viên đó
  const myProfile =
    linkedProfile ??
    members.find((m) => m.publicEmail?.toLowerCase() === viewer.email.toLowerCase()) ??
    null;

  const qNorm = removeVietnameseTones(question);
  const words = qNorm.split(/[^a-z0-9]+/).filter(Boolean);
  const hasAny = (phrases: string[]) => phrases.some((p) => qNorm.includes(p));

  // Kiểm tra xem người dùng đang hỏi cho chính mình hay hỏi giúp 1 sinh viên cụ thể theo Tên / MSSV
  const mentionedStudent = members.find((m) => {
    if (m.studentCode && qNorm.includes(m.studentCode.toLowerCase())) return true;
    const nameNorm = removeVietnameseTones(m.fullName);
    if (nameNorm.length > 4 && qNorm.includes(nameNorm)) return true;
    const parts = nameNorm.split(/\s+/).filter(Boolean);
    if (parts.length >= 3) {
      const lastTwo = parts.slice(-2).join(" ");
      if (lastTwo.length >= 7 && qNorm.includes(lastTwo)) return true;
    }
    return false;
  });

  const targetStudent = mentionedStudent ?? myProfile;
  const effectiveStudentCode = targetStudent?.studentCode ?? savedTvu?.tvuUsername ?? null;
  const targetSchedules = allSchedules
    .filter((s) => !s.studentCode || (effectiveStudentCode && s.studentCode === effectiveStudentCode))
    .sort((a, b) => dayOrder(a.dayOfWeek) - dayOrder(b.dayOfWeek) || a.timeSlot.localeCompare(b.timeSlot));

  const wantsAutoNavigate = hasAny([
    "mo trang",
    "vao trang",
    "truy cap trang",
    "chuyen den trang",
    "mo ho so",
    "vao ho so",
    "dan toi",
    "dua toi den",
  ]);

  const targetProfileLink = targetStudent ? `/thanh-vien/${targetStudent.id}#lich-hoc` : undefined;
  const targetActionLabel = targetStudent
    ? `Xem lịch học & phòng học trên hồ sơ ${targetStudent.fullName}`
    : undefined;

  const wantsSwitchTvu = hasAny([
    "doi tai khoan",
    "tai khoan khac",
    "chuyen tai khoan",
    "kiem tra tai khoan khac",
    "dang nhap tai khoan khac",
  ]);

  const wantsTvuSync =
    wantsSwitchTvu ||
    hasAny([
      "ttsv",
      "tvu",
      "tkb-tuan",
      "tkb tuan",
      "dong bo",
      "lay lich tu truong",
      "cap nhat tkb",
      "dang nhap tvu",
    ]);

  const askTuition = hasAny([
    "hoc phi",
    "cong no",
    "dong tien",
    "no hoc phi",
    "con no",
    "thieu tien",
    "no tien",
    "tien hoc",
    "tien truong",
    "mien giam",
  ]);
  const askSubjectList = hasAny([
    "danh sach mon",
    "cac mon hoc",
    "mon hoc nao",
    "may mon",
    "hoc nhung mon",
    "chuong trinh dao tao",
    "ctdt",
  ]);
  const askSchoolNotice = hasAny(["thong bao", "ban quan tri", "nha truong", "tin moi", "co gi moi", "da ghim"]);

  // Kiểm tra lọc theo ngày tương đối (hôm nay / ngày mai / ngày mốt) hoặc Thứ cụ thể (Thứ 2 .. Chủ nhật)
  const vnToday = getVietnamDateParts(0);
  const vnTomorrow = getVietnamDateParts(1);
  const vnDayAfter = getVietnamDateParts(2);

  const dayFilters: { keys: string[]; match: string; label: string; dmy?: string }[] = [
    { keys: ["hom nay", "bua nay", "ngay nay"], match: vnToday.thuNorm, label: `Hôm nay — ${vnToday.label}`, dmy: vnToday.dmy },
    { keys: ["ngay mai", "bua mai"], match: vnTomorrow.thuNorm, label: `Ngày mai — ${vnTomorrow.label}`, dmy: vnTomorrow.dmy },
    { keys: ["ngay mot", "bua mot"], match: vnDayAfter.thuNorm, label: `Ngày mốt — ${vnDayAfter.label}`, dmy: vnDayAfter.dmy },
    { keys: ["thu 2", "thu hai"], match: "thu 2", label: "Thứ 2" },
    { keys: ["thu 3", "thu ba"], match: "thu 3", label: "Thứ 3" },
    { keys: ["thu 4", "thu tu"], match: "thu 4", label: "Thứ 4" },
    { keys: ["thu 5", "thu nam"], match: "thu 5", label: "Thứ 5" },
    { keys: ["thu 6", "thu sau"], match: "thu 6", label: "Thứ 6" },
    { keys: ["thu 7", "thu bay"], match: "thu 7", label: "Thứ 7" },
    { keys: ["chu nhat"], match: "chu nhat", label: "Chủ nhật" },
  ];
  const matchedDay = dayFilters.find((d) => hasAny(d.keys));

  const askExam = hasAny([
    "lich thi",
    "ngay thi",
    "gio thi",
    "phong thi",
    "khi nao thi",
    "thi cuoi ky",
    "thi mon",
    "han nop",
    "deadline",
  ]);

  const askScheduleOrRoom =
    wantsTvuSync ||
    Boolean(matchedDay) ||
    wantsAutoNavigate ||
    hasAny([
      "lich hoc",
      "thoi khoa bieu",
      "tkb",
      "phong hoc",
      "hoc phong nao",
      "phong may",
      "o phong nao",
      "hoc o dau",
      "hoc mon gi",
      "lich cua toi",
      "trang thong tin",
    ]);

  // Nếu người dùng muốn đổi tài khoản TVU khác HOẶC chưa lưu tài khoản TVU mà hỏi lịch học/học phí/môn học -> hiện khung nhập tài khoản TVU (chỉ hỏi 1 lần, có ghi nhớ)
  const needsTvuData = askScheduleOrRoom || askExam || askTuition || askSubjectList;
  if (wantsSwitchTvu || (wantsTvuSync && !savedTvu) || (needsTvuData && !savedTvu && targetSchedules.length === 0)) {
    const suggestedMssv = wantsSwitchTvu ? "" : (targetStudent?.studentCode ?? "");
    const studentLabel = targetStudent
      ? `**${targetStudent.fullName}**${suggestedMssv ? ` (MSSV: **${suggestedMssv}**)` : ""}`
      : `bạn`;

    return {
      mode: "database-rag",
      requestTvuAuth: true,
      defaultTvuUser: suggestedMssv,
      navigateTo: targetProfileLink,
      actionLabel: targetActionLabel,
      reply: [
        wantsSwitchTvu
          ? `🔄 **Đổi tài khoản truy cập cổng sinh viên TVU (https://ttsv.tvu.edu.vn):**`
          : `🔗 **Kết nối Cổng thông tin sinh viên TVU (https://ttsv.tvu.edu.vn/#/tkb-tuan):**`,
        ``,
        `Bạn vui lòng nhập **Tài khoản (MSSV)** và **Mật khẩu \`ttsv.tvu.edu.vn\`** bên dưới để mình truy cập lấy **Thời khóa biểu tuần, Phòng học, Lịch thi, Danh sách môn học, Học phí & Thông báo** cho ${studentLabel}.`,
        `*(Hệ thống sẽ **lưu mã hóa AES-256** để các lần sau tự động tra cứu mà **không hỏi lại mật khẩu**, chỉ khi bạn bấm **Đổi tài khoản** mới cần nhập lại).*`,
      ].join("\n"),
    };
  }

  // 1. Gọi AI Agent xử lý ngôn ngữ tự nhiên (Gemini / Groq / Vercel AI Gateway / OpenAI) kèm toàn bộ dữ liệu thật
  const totalDebtText =
    tvuCache?.totalDebtFormatted ??
    (tvuCache?.tuition?.length
      ? `${tvuCache.tuition
        .reduce((s, t) => s + Math.max(0, Number(String(t.debt).replace(/[^0-9.-]/g, "")) || 0), 0)
        .toLocaleString("vi-VN")} đ`
      : "Chưa có dữ liệu");

  const targetSummary = targetStudent ? summarize(targetStudent.grades) : null;
  const systemContext = [
    `Bạn là Trợ lý Học vụ AI thông minh của lớp DA26TTNT (Ngành Trí tuệ Nhân tạo).`,
    `Người đang trò chuyện: ${viewer.displayName} (${viewer.email}).`,
    `Ngày hôm nay (giờ Việt Nam): ${vnToday.label}. Ngày mai: ${vnTomorrow.label}.`,
    targetStudent
      ? `Sinh viên đang tra cứu: ${targetStudent.fullName} (MSSV: ${targetStudent.studentCode ?? "—"}, hồ sơ: /thanh-vien/${targetStudent.id}#lich-hoc).`
      : `Chưa gắn MSSV cụ thể.`,
    `Nguyên tắc trả lời:`,
    `- Hiểu ngôn ngữ tự nhiên, câu hỏi đời thường của sinh viên Việt Nam và trả lời thân thiện, ngắn gọn, chính xác theo dữ liệu dưới đây (không bịa số liệu).`,
    `- QUAN TRỌNG VỀ NGÀY HỌC: Nếu sinh viên hỏi "hôm nay", "ngày mai" hoặc một Thứ cụ thể, CHỈ trả lời đúng các môn của ngày đó (ghi rõ Thứ/Ngày, Tên môn, Tiết, Giờ học, Phòng học đã giải mã), KHÔNG hiển thị toàn bộ cả tuần. Nếu ngày đó không có môn nào thì báo rõ ngày đó không có lịch học.`,
    `- QUAN TRỌNG VỀ GIỜ HỌC & PHÒNG HỌC TVU: Tiết 1–4 là 07:00 - 10:40, Tiết 6–9 là 13:00 - 16:40. Phòng dạng B31.103 là Tòa B3, Khu 1, Lầu 1, Phòng 3.`,
    `- QUAN TRỌNG VỀ HỌC PHÍ: Khi sinh viên hỏi về học phí / công nợ / tiền còn thiếu, CHỈ ghi rõ con số cuối cùng là **Tổng học phí còn nợ** (không liệt kê dài dòng các khoản cũ).`,
    ``,
    `=== LỊCH HỌC, PHÒNG HỌC & LỊCH THI ===`,
    ...targetSchedules.map(
      (s) =>
        `- ${s.dayOfWeek} | ${s.timeSlot} | ${s.subjectName} | Phòng: ${decodeTvuRoom(s.room)}${s.lecturer ? ` | GV: ${s.lecturer}` : ""}${s.examDate ? ` | Thi: ${s.examDate} (${s.examTime ?? ""}) phòng ${decodeTvuRoom(s.examRoom ?? s.room)}` : ""}`,
    ),
    ``,
    `=== TỔNG HỌC PHÍ CÒN NỢ ===`,
    `Tổng học phí còn nợ hiện tại: ${totalDebtText}`,
    ``,
    `=== DANH SÁCH MÔN HỌC TVU (${tvuCache?.subjects?.length ?? 0} môn) ===`,
    ...(tvuCache?.subjects ?? []).slice(0, 20).map((m) => `- ${m.name} (${m.code}, ${m.credits} TC)${m.score10 ? `: ${m.score10}` : ""}`),
    ``,
    `=== THÔNG BÁO MỚI NHẤT TỪ BAN QUẢN TRỊ LỚP & NHÀ TRƯỜNG ===`,
    ...announcements.slice(0, 8).map((a) => `- [${a.category}] ${a.title} (/thong-bao/${a.id})`),
    ...(tvuCache?.schoolNotices ?? []).slice(0, 6).map((n) => `- [TVU] ${n.title}${n.date ? ` (${n.date})` : ""}`),
    ``,
    `=== CỐ VẤN HỌC TẬP, BAN CÁN SỰ & ĐIỂM ===`,
    advisor ? `CVHT: ${advisor.fullName ?? "—"}, Email: ${advisor.publicEmail ?? "—"}, Giờ tiếp SV: ${advisor.officeHours ?? "—"}` : "",
    ...positions.map((p) => `- ${p.title}: ${p.member.fullName}`),
    targetStudent
      ? `Điểm cá nhân: Chuyên cần ${targetStudent.attendanceScore ?? "—"}/10, Khen thưởng ${targetStudent.rewardScore ?? "—"}/10, GPA10: ${targetSummary?.gpa10 ?? "—"}, GPA4: ${targetSummary?.gpa4 ?? "—"}, Xếp loại: ${targetSummary?.rank ?? "—"}.`
      : "",
    ...knowledge.map((k) => `[${TOPIC_LABEL[k.topic]}] ${k.title}: ${k.content}`),
  ].join("\n");

  const llmReply = await callNaturalLanguageAgent(systemContext, history, question);
  if (llmReply) {
    return {
      reply: llmReply.text,
      mode: llmReply.mode,
      navigateTo: targetProfileLink,
      actionLabel: targetActionLabel,
      autoNavigate: wantsAutoNavigate && !!targetProfileLink,
    };
  }

  // 2. Bộ máy Tư vấn Học vụ thông minh đọc trực tiếp từ File dữ liệu Admin & Hồ sơ sinh viên
  // (A) Lời chào / Hướng dẫn
  if (
    qNorm.length <= 28 &&
    /\b(xin chao|chao ai|hello|hi|ban la ai|giup gi|lam duoc gi)\b/.test(qNorm) &&
    !askScheduleOrRoom &&
    !askExam &&
    !askTuition &&
    !askSubjectList &&
    !askSchoolNotice &&
    !hasAny(["diem", "co van", "lop truong"])
  ) {
    return {
      mode: "database-rag",
      navigateTo: myProfile ? `/thanh-vien/${myProfile.id}#lich-hoc` : undefined,
      actionLabel: myProfile ? `Mở hồ sơ & lịch học của ${myProfile.fullName}` : undefined,
      reply: [
        `Xin chào **${viewer.displayName}**! Mình là **Trợ lý Học vụ AI lớp DA26TTNT**.`,
        `Mình đã đồng bộ dữ liệu lịch học – lịch thi từ tệp dữ liệu của Quản trị viên${myProfile ? ` và kết nối với hồ sơ sinh viên **${myProfile.fullName} (${myProfile.studentCode ?? "—"})**` : ""}.`,
        ``,
        `Bạn có thể hỏi mình ngay:`,
        `• **Xem lịch học & phòng học cá nhân:** *"Xem lịch học và phòng học của tôi"*, *"Thứ 2 học ở phòng nào?"*`,
        `• **Tra cứu giúp bạn trong lớp:** *"Xem lịch học và phòng học của 119526038"*`,
        `• **Mở thẳng trang hồ sơ:** *"Mở trang thông tin của tôi xem lịch học"*`,
        `• **Xem lịch thi & phòng thi:** *"Lịch thi học kỳ này và phòng thi?"*`,
        `• **Điểm số, Cố vấn HT & Thông báo:** *"Điểm GPA của tôi?"*, *"Lịch gặp Cố vấn học tập?"*`,
      ].join("\n"),
    };
  }

  const sections: string[] = [];

  // (B) Hỏi về LỊCH HỌC & PHÒNG HỌC (lọc đúng theo ngày nếu hỏi hôm nay / ngày mai / Thứ X)
  if (askScheduleOrRoom) {
    const filtered = matchedDay
      ? targetSchedules.filter((s) => {
          const dayNorm = removeVietnameseTones(s.dayOfWeek);
          if (matchedDay.dmy && s.dayOfWeek.includes(matchedDay.dmy)) return true;
          return dayNorm.includes(matchedDay.match);
        })
      : targetSchedules;

    const studentHeader = targetStudent
      ? `📅 **Lịch học & Phòng học của ${targetStudent.fullName} (MSSV: ${targetStudent.studentCode ?? "—"})${matchedDay ? ` — ${matchedDay.label}` : ""}:**`
      : `📅 **Lịch học & Phòng học${matchedDay ? ` — ${matchedDay.label}` : " lớp DA26TTNT"}:**`;

    const lines: string[] = [studentHeader];

    if (filtered.length === 0) {
      lines.push(
        matchedDay
          ? `✅ **${matchedDay.label}** bạn **không có lịch học** nào!`
          : `Hiện Quản trị viên chưa cập nhật lịch học trong hệ thống.`,
      );
    } else {
      for (const s of filtered) {
        lines.push(
          `• **${s.dayOfWeek}** · **${s.timeSlot}**: **${s.subjectName}**${s.subjectCode ? ` [${s.subjectCode}]` : ""}\n  📍 **Phòng học:** **${decodeTvuRoom(s.room)}**${s.lecturer ? ` · GV: ${s.lecturer}` : ""}`,
        );
      }
    }

    const roomGuide = knowledge.find((k) => k.topic === "FAQ" && removeVietnameseTones(k.title).includes("phong hoc"));
    if (roomGuide && hasAny(["phong hoc", "o dau", "toa nha", "tim phong"])) {
      lines.push(`\n🧭 **Mẹo tìm phòng nhanh:**\n${roomGuide.content}`);
    }

    if (targetStudent) {
      lines.push(
        wantsAutoNavigate
          ? `\n✅ **Mình đang chuyển bạn tới thẳng mục Lịch học & Phòng học trên trang thông tin của ${targetStudent.fullName}!**`
          : `\n👉 Bạn có thể bấm nút bên dưới để mở trực tiếp bảng **Lịch học & Phòng học** trên trang hồ sơ của **${targetStudent.fullName}** (/thanh-vien/${targetStudent.id}#lich-hoc).`,
      );
    }
    sections.push(lines.join("\n"));
  }

  // (C) Hỏi về LỊCH THI & PHÒNG THI
  if (askExam) {
    const examSchedules = targetSchedules.filter((s) => s.examDate);
    const examDocs = knowledge.filter((k) => k.topic === "EXAM");
    const deadlineNotices = announcements.filter((a) => a.deadline && a.deadline >= now);

    const header = targetStudent
      ? `📝 **Lịch thi & Phòng thi của ${targetStudent.fullName} (${targetStudent.studentCode ?? "DA26TTNT"}):**`
      : `📝 **Lịch thi & Phòng thi lớp DA26TTNT:**`;

    const lines: string[] = [header];
    if (examSchedules.length > 0) {
      for (const s of examSchedules) {
        lines.push(
          `• **${s.subjectName}**${s.subjectCode ? ` (${s.subjectCode})` : ""}: Ngày **${s.examDate}** · Giờ: **${s.examTime ?? "Theo thông báo"}** · 📍 **Phòng thi: ${s.examRoom ?? s.room}**${s.note ? ` *(${s.note})*` : ""}`,
        );
      }
    } else {
      lines.push(`Hiện chưa có ngày thi cụ thể cho từng môn trong tệp dữ liệu.`);
    }

    if (deadlineNotices.length > 0) {
      lines.push(`\n⏰ **Hạn chót (Deadline) thông báo sắp tới:**`);
      for (const a of deadlineNotices.slice(0, 4)) {
        lines.push(`• **${a.title}** — Hạn: **${formatDate(a.deadline)}** (/thong-bao/${a.id})`);
      }
    }

    for (const d of examDocs.slice(0, 1)) {
      lines.push(`\n⚠️ **${d.title}:**\n${d.content}`);
    }
    sections.push(lines.join("\n"));
  }

  // (C2) Hỏi về HỌC PHÍ & CÔNG NỢ từ ttsv.tvu.edu.vn — CHỈ ghi con số cuối cùng còn nợ (Tổng nợ)
  if (askTuition) {
    const tuition = tvuCache?.tuition ?? [];
    if (tuition.length > 0 || tvuCache?.totalDebt !== undefined) {
      const debtNum =
        tvuCache?.totalDebt ??
        tuition.reduce((sum, t) => sum + Math.max(0, Number(String(t.debt).replace(/[^0-9.-]/g, "")) || 0), 0);
      const debtLabel = `${debtNum.toLocaleString("vi-VN")} đ`;
      sections.push(
        `💰 **Tổng học phí còn nợ (${savedTvu?.studentName ?? savedTvu?.tvuUsername ?? "Sinh viên"}):** **${debtLabel}**${debtNum === 0 ? " *(Đã hoàn thành, không còn nợ học phí)*" : ""}`,
      );
    } else {
      sections.push(
        `💰 Hiện chưa có dữ liệu học phí của tài khoản **${savedTvu?.tvuUsername ?? ""}**. Bạn có thể bấm nút **🔄 Làm mới** trên thanh trạng thái TVU để cập nhật lại.`,
      );
    }
  }

  // (C3) Hỏi về DANH SÁCH MÔN HỌC / CHƯƠNG TRÌNH ĐÀO TẠO
  if (askSubjectList) {
    const subjects = tvuCache?.subjects ?? [];
    if (subjects.length > 0) {
      const lines = [
        `📚 **Danh sách môn học đã đồng bộ từ ttsv.tvu.edu.vn (${subjects.length} môn):**`,
        ...subjects.slice(0, 12).map(
          (m) =>
            `• **${m.name}** (${m.code}${m.credits ? ` · ${m.credits} TC` : ""})${m.score10 ? ` — Điểm TK: **${m.score10}**${m.letter ? ` (${m.letter})` : ""}` : ""}`,
        ),
      ];
      sections.push(lines.join("\n"));
    } else if (targetSchedules.length > 0) {
      const lines = [
        `📚 **Danh sách học phần trong Thời khóa biểu hiện tại (${targetSchedules.length} môn):**`,
        ...targetSchedules.map((s) => `• **${s.subjectName}**${s.subjectCode ? ` (${s.subjectCode})` : ""} — ${s.dayOfWeek}, Phòng **${s.room}**`),
      ];
      sections.push(lines.join("\n"));
    }
  }

  // (C4) Hỏi về THÔNG BÁO MỚI NHẤT từ Ban quản trị lớp & Nhà trường (ttsv.tvu.edu.vn)
  if (askSchoolNotice && !askExam && !askScheduleOrRoom) {
    const lines: string[] = [];
    if (announcements.length > 0) {
      lines.push(`📢 **Thông báo mới nhất từ Ban quản trị lớp DA26TTNT:**`);
      for (const a of announcements.slice(0, 4)) {
        lines.push(
          `• ${a.pinned ? "📌 **[Ghim]** " : ""}**${a.title}** (${a.category} · ${formatDate(a.publishedAt)}) — Xem: /thong-bao/${a.id}`,
        );
      }
    }
    const schoolNotices = tvuCache?.schoolNotices ?? [];
    if (schoolNotices.length > 0) {
      lines.push(`\n🏫 **Thông báo mới nhất từ Ban quản trị ttsv.tvu.edu.vn:**`);
      for (const n of schoolNotices.slice(0, 5)) {
        lines.push(`• **${n.title}**${n.date ? ` (${n.date})` : ""}${n.summary ? `\n  _${n.summary}_` : ""}`);
      }
    }
    if (lines.length > 0) sections.push(lines.join("\n"));
  }

  // (D) Hỏi cụ thể về một MÔN HỌC (ví dụ: "môn Python học phòng nào, khi nào thi?")
  if (sections.length === 0) {
    const matchedCourses = targetSchedules.filter((s) => scoreMatch(`${s.subjectName} ${s.subjectCode ?? ""}`, words) >= 3);
    if (matchedCourses.length > 0) {
      const lines = [
        `📘 **Thông tin học phần tra cứu cho ${targetStudent ? targetStudent.fullName : "lớp DA26TTNT"}:**`,
      ];
      for (const s of matchedCourses) {
        lines.push(
          `• **${s.subjectName}** ${s.subjectCode ? `(${s.subjectCode})` : ""}:\n  - **Lịch học:** ${s.dayOfWeek}, ${s.timeSlot} tại **Phòng ${s.room}**${s.lecturer ? ` (GV: ${s.lecturer})` : ""}\n  - **Lịch thi:** ${s.examDate ? `Ngày **${s.examDate}** (${s.examTime ?? ""}) tại **Phòng thi ${s.examRoom ?? s.room}**` : "Chưa có lịch thi"}`,
        );
      }
      sections.push(lines.join("\n"));
    }
  }

  // (E) Hỏi về ĐIỂM SỐ / KẾT QUẢ HỌC TẬP
  if (hasAny(["diem", "gpa", "xep loai", "hoc luc", "chuyen can", "khen thuong", "tin chi"])) {
    if (targetStudent) {
      const isSelf = myProfile?.id === targetStudent.id;
      const canSeeScores = isSelf || viewer.role !== "MEMBER";
      if (!canSeeScores) {
        sections.push(`🔒 Để bảo mật quyền riêng tư, bạn chỉ xem được chi tiết điểm số của chính mình.`);
      } else {
        const sum = summarize(targetStudent.grades);
        const lines = [
          `📊 **Kết quả học tập của ${targetStudent.fullName} (MSSV: ${targetStudent.studentCode ?? "—"}):**`,
          `• **Chuyên cần:** **${targetStudent.attendanceScore ?? "—"}/10** | **Khen thưởng:** **${targetStudent.rewardScore ?? "—"}/10**`,
          `• **GPA hệ 10:** **${sum.gpa10?.toFixed(2) ?? "Chưa có điểm môn"}** | **GPA hệ 4:** **${sum.gpa4?.toFixed(2) ?? "—"}** | **Xếp loại:** **${sum.rank}**`,
        ];
        if (targetStudent.grades.length > 0) {
          for (const g of targetStudent.grades.slice(0, 6)) {
            lines.push(`• ${g.subjectName} (${g.credits} TC): Điểm TK = **${g.final10 ?? "—"}**`);
          }
        }
        sections.push(lines.join("\n"));
      }
    } else {
      const rule = knowledge.find((k) => k.topic === "ACADEMIC");
      if (rule) sections.push(`📊 **${rule.title}:**\n${rule.content}`);
    }
  }

  // (F) Hỏi về CỐ VẤN HỌC TẬP & BAN CÁN SỰ
  if (hasAny(["co van", "cvht", "lich tiep", "vo thanh"])) {
    if (advisor) {
      sections.push(
        `👨‍🏫 **Cố vấn học tập lớp DA26TTNT:**\n• **${advisor.fullName ?? "Thầy Võ Thành C"}** (${advisor.title ?? "Giảng viên CVHT"})\n• **Email:** ${advisor.publicEmail ?? "—"} | **Giờ tiếp SV:** **${advisor.officeHours ?? "Chiều Thứ 3 & Thứ 5"}**\n👉 Chi tiết tại: /co-van`,
      );
    }
  }

  if (hasAny(["ban can su", "bcs", "lop truong", "lop pho", "bi thu"])) {
    if (positions.length > 0) {
      sections.push(
        `🛡️ **Ban cán sự lớp DA26TTNT:**\n` +
        positions.map((p) => `• **${p.title}:** **${p.member.fullName}** (MSSV: ${p.member.studentCode ?? "—"})`).join("\n") +
        `\n👉 Xem tại: /ban-can-su`,
      );
    }
  }

  // (G) Nếu nhắc tên / MSSV 1 sinh viên mà chưa hỏi riêng mục nào -> trả về tóm tắt hồ sơ + lịch học & phòng học của bạn đó!
  if (sections.length === 0 && mentionedStudent) {
    const pos = mentionedStudent.positions.length
      ? mentionedStudent.positions.map((p) => p.title).join(", ")
      : "Thành viên";
    const lines = [
      `👤 **Hồ sơ & Lịch học của ${mentionedStudent.fullName} (MSSV: ${mentionedStudent.studentCode ?? "—"}):**`,
      `• **Vai trò:** ${pos} | **Email:** ${mentionedStudent.publicEmail ?? "—"}`,
      `• **Số môn trong thời khóa biểu hiện tại:** **${targetSchedules.length} học phần**`,
      ...targetSchedules.slice(0, 5).map((s) => `  - ${s.dayOfWeek} (${s.timeSlot}): **${s.subjectName}** — 📍 Phòng **${s.room}**`),
    ];
    sections.push(lines.join("\n"));
  }

  if (sections.length > 0) {
    return {
      reply: sections.join("\n\n---\n\n"),
      mode: "database-rag",
      navigateTo: targetProfileLink,
      actionLabel: targetActionLabel,
      autoNavigate: wantsAutoNavigate && !!targetProfileLink,
    };
  }

  // (H) Tìm kiếm mở rộng trong Kho tri thức AI & Thông báo lớp
  const matchedDocs = knowledge
    .map((k) => ({ item: k, score: scoreMatch(`${k.title} ${k.content}`, words) }))
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score);

  const matchedNotices = announcements
    .map((a) => ({ item: a, score: scoreMatch(`${a.title} ${a.summary ?? ""} ${a.content}`, words) }))
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score);

  if (matchedDocs.length > 0 || matchedNotices.length > 0) {
    const lines = [`💡 **Thông tin tra cứu từ dữ liệu lớp DA26TTNT:**`];
    for (const { item } of matchedDocs.slice(0, 2)) {
      lines.push(`\n**${item.title}**\n${item.content}`);
    }
    for (const { item } of matchedNotices.slice(0, 2)) {
      lines.push(`\n📢 **${item.title}** (${formatDate(item.publishedAt)}) — Xem tại: /thong-bao/${item.id}`);
    }
    return {
      reply: lines.join("\n"),
      mode: "database-rag",
      navigateTo: targetProfileLink,
      actionLabel: targetActionLabel,
    };
  }

  return {
    mode: "database-rag",
    navigateTo: targetProfileLink,
    actionLabel: targetActionLabel,
    reply: [
      `Mình chưa tìm thấy dữ liệu khớp với *"${question}"* trong tệp dữ liệu hiện tại của Quản trị viên.`,
      ``,
      `Gợi ý các câu hỏi bạn có thể thử ngay:`,
      `• *"Xem lịch học và phòng học của tôi"*`,
      `• *"Mở trang thông tin của tôi xem lịch học"*`,
      `• *"Thứ 2 học môn gì, ở phòng nào?"*`,
      `• *"Lịch thi và phòng thi học kỳ này?"*`,
      `• *"Xem lịch học của MSSV 119526038"*`,
    ].join("\n"),
  };
}
