import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import type { Prisma } from "@prisma/client";
import { HttpError } from "@/lib/api";
import { audit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizeStudentCode, sanitizeText } from "@/lib/text";

const TVU_ORIGIN = "https://ttsv.tvu.edu.vn";
const API_BASES = [`${TVU_ORIGIN}/api`, `${TVU_ORIGIN}/public/api`];

const COMMON_HEADERS = {
  Accept: "application/json, text/plain, */*",
  Origin: TVU_ORIGIN,
  Referer: `${TVU_ORIGIN}/`,
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

function getEncryptionKey() {
  const secret = process.env.SESSION_SECRET || "da26ttnt-local-dev-tvu-key-32bytes";
  return createHash("sha256").update(secret).digest();
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${encrypted.toString("base64")}`;
}

export function decryptSecret(encoded: string): string {
  const [ivB64, tagB64, dataB64] = encoded.split(".");
  if (!ivB64 || !tagB64 || !dataB64) throw new Error("Dữ liệu mã hóa không hợp lệ.");
  const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]);
  return decrypted.toString("utf8");
}

export type TvuTietInfo = { tiet?: number; gio_bat_dau?: string; gio_ket_thuc?: string };

export type TvuTkbItem = {
  ma_mon?: string;
  ten_mon?: string;
  ma_nhom?: string;
  thu_kieu_so?: number;
  tiet_bat_dau?: number;
  so_tiet?: number;
  ma_phong?: string;
  ten_giang_vien?: string;
  ngay_hoc?: string;
};

export type TvuWeek = {
  tuan_hoc_ky?: number;
  thong_tin_tuan?: string;
  ngay_bat_dau?: string;
  ngay_ket_thuc?: string;
  ds_thoi_khoa_bieu?: TvuTkbItem[];
};

export type TvuExamItem = {
  ma_mon?: string;
  ten_mon?: string;
  ngay_thi?: string;
  gio_bat_dau?: string;
  so_phut?: string | number;
  ma_phong?: string;
  hinh_thuc_thi?: string;
};

export type TvuSubjectSummary = {
  code: string;
  name: string;
  credits: string;
  score10?: string;
  score4?: string;
  letter?: string;
};

export type TvuTuitionSummary = {
  semester: string;
  mustPay: string;
  paid: string;
  debt: string;
};

export type TvuNoticeSummary = {
  title: string;
  date?: string;
  summary?: string;
};

export type TvuCachedData = {
  weekInfo?: string;
  subjects: TvuSubjectSummary[];
  tuition: TvuTuitionSummary[];
  totalDebt?: number;
  totalDebtFormatted?: string;
  schoolNotices: TvuNoticeSummary[];
};

export type TvuRawPayloads = {
  studentDisplayName?: string;
  semesterLabel?: string;
  tkbData?: { ds_tiet_trong_ngay?: TvuTietInfo[]; ds_tuan_tkb?: TvuWeek[] };
  examData?: { ds_lich_thi?: TvuExamItem[] };
  gradesData?: Record<string, unknown>;
  tuitionData?: Record<string, unknown>;
  noticesData?: Record<string, unknown>;
};

/** Giải mã ký hiệu phòng học Đại học Trà Vinh (VD: B31.103 → Tòa B3, Khu 1, Lầu 1, Phòng 3). */
export function decodeTvuRoom(room: string): string {
  const m = room.trim().match(/\b([A-Z]\d)(\d)\.(\d)(\d{2})\b/i);
  if (!m) return room.trim();
  const building = m[1].toUpperCase();
  const zone = m[2];
  const floor = m[3];
  const roomNum = Number(m[4]);
  return `${room.trim()} (Tòa ${building}, Khu ${zone}, Lầu ${floor}, Phòng ${roomNum})`;
}

/** Khung giờ chuẩn theo tiết của Trường Đại học Trà Vinh (Tiết 1–4: 07:00 - 10:40, Tiết 6–9: 13:00 - 16:40). */
const TVU_PERIOD_CLOCK: Record<number, { start: string; end: string }> = {
  1: { start: "07:00", end: "07:50" },
  2: { start: "07:50", end: "08:40" },
  3: { start: "09:00", end: "09:50" },
  4: { start: "09:50", end: "10:40" },
  5: { start: "10:40", end: "11:30" },
  6: { start: "13:00", end: "13:50" },
  7: { start: "13:50", end: "14:40" },
  8: { start: "15:00", end: "15:50" },
  9: { start: "15:50", end: "16:40" },
  10: { start: "16:40", end: "17:30" },
  11: { start: "18:00", end: "18:50" },
  12: { start: "18:50", end: "19:40" },
};

export function formatTvuPeriodRange(
  startPeriod: number,
  endPeriod: number,
  tietMap?: Map<number, TvuTietInfo>,
): string {
  const startClock = TVU_PERIOD_CLOCK[startPeriod]?.start ?? tietMap?.get(startPeriod)?.gio_bat_dau;
  const endClock = TVU_PERIOD_CLOCK[endPeriod]?.end ?? tietMap?.get(endPeriod)?.gio_ket_thuc;
  const clockRange = startClock && endClock ? ` (${startClock} - ${endClock})` : "";
  return `Tiết ${startPeriod}–${endPeriod}${clockRange}`;
}

function parseVnDate(dmy?: string): Date | null {
  if (!dmy) return null;
  const m = dmy.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
}

function formatIsoDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

function thuLabel(thu?: number): string {
  if (!thu) return "Chưa xếp thứ";
  if (thu === 8 || thu === 1) return "Chủ nhật";
  return `Thứ ${thu}`;
}

function parseMoneyNumber(v: unknown): number {
  if (v === null || v === undefined || v === "") return 0;
  const n = Number(String(v).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function formatMoney(v: unknown): string {
  if (v === null || v === undefined || v === "") return "0 đ";
  const n = parseMoneyNumber(v);
  return `${n.toLocaleString("vi-VN")} đ`;
}

function extractSubjects(gradesData?: Record<string, unknown>): TvuSubjectSummary[] {
  const list: TvuSubjectSummary[] = [];
  const semesters = (gradesData?.ds_diem_hocky as Record<string, unknown>[] | undefined) ?? [];
  for (const hk of semesters) {
    const mons = (hk.ds_diem_mon_hoc as Record<string, unknown>[] | undefined) ?? [];
    for (const m of mons) {
      const name = String(m.ten_mon ?? m.ten_mon_eg ?? "").trim();
      if (!name) continue;
      list.push({
        code: String(m.ma_mon ?? ""),
        name: sanitizeText(name),
        credits: String(m.so_tin_chi ?? ""),
        score10: m.diem_tk !== undefined && m.diem_tk !== null ? String(m.diem_tk) : undefined,
        score4: m.diem_tk_so !== undefined && m.diem_tk_so !== null ? String(m.diem_tk_so) : undefined,
        letter: m.diem_tk_chu ? String(m.diem_tk_chu) : undefined,
      });
    }
  }
  return list.slice(0, 60);
}

function extractTuition(tuitionData?: Record<string, unknown>): TvuTuitionSummary[] {
  const rows =
    (tuitionData?.ds_hoc_phi_hoc_ky as Record<string, unknown>[] | undefined) ??
    (tuitionData?.ds_phai_thu as Record<string, unknown>[] | undefined) ??
    [];
  return rows.slice(0, 12).map((r) => ({
    semester: sanitizeText(String(r.ten_hoc_ky ?? r.hoc_ky ?? "Học kỳ")),
    mustPay: formatMoney(r.phai_thu ?? r.hoc_phi ?? 0),
    paid: formatMoney(r.da_thu ?? r.mien_giam ?? 0),
    debt: formatMoney(r.con_no ?? 0),
  }));
}

function extractNotices(noticesData?: Record<string, unknown>): TvuNoticeSummary[] {
  const rows =
    (noticesData?.ds_bai_viet as Record<string, unknown>[] | undefined) ??
    (noticesData?.ds_thong_bao as Record<string, unknown>[] | undefined) ??
    [];
  return rows.slice(0, 10).map((r) => ({
    title: sanitizeText(String(r.tieu_de ?? r.ten_thong_bao ?? "Thông báo nhà trường")),
    date: r.ngay_dang ? formatIsoDate(String(r.ngay_dang)) : undefined,
    summary: r.tom_tat ? sanitizeText(String(r.tom_tat)).slice(0, 200) : undefined,
  }));
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 12_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function getSavedTvuAccountStatus(userId: string) {
  const acc = await prisma.tvuAccount.findUnique({
    where: { userId },
    select: { tvuUsername: true, studentName: true, semesterLabel: true, lastSyncedAt: true },
  });
  if (!acc) return { linked: false as const };
  return { linked: true as const, ...acc };
}

export async function deleteSavedTvuAccount(userId: string) {
  await prisma.tvuAccount.deleteMany({ where: { userId } });
  return { deleted: true };
}

export async function saveParsedTvuSchedule(
  rawUsername: string,
  payload: TvuRawPayloads,
  actor: SessionUser,
  options?: { passwordToSave?: string; remember?: boolean },
) {
  const username = normalizeStudentCode(rawUsername.trim()) ?? rawUsername.trim();
  const semesterLabel = payload.semesterLabel || "Học kỳ hiện tại";

  const tietMap = new Map<number, TvuTietInfo>();
  for (const t of payload.tkbData?.ds_tiet_trong_ngay ?? []) {
    if (t.tiet) tietMap.set(t.tiet, t);
  }

  const examByCode = new Map<string, TvuExamItem>();
  for (const ex of payload.examData?.ds_lich_thi ?? []) {
    if (ex.ma_mon) examByCode.set(ex.ma_mon.trim(), ex);
  }

  const weeks = payload.tkbData?.ds_tuan_tkb ?? [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let selectedWeek =
    weeks.find((w) => {
      const start = parseVnDate(w.ngay_bat_dau);
      const end = parseVnDate(w.ngay_ket_thuc);
      if (!start || !end) return false;
      end.setHours(23, 59, 59, 999);
      return today >= start && today <= end;
    }) ?? null;

  if (!selectedWeek || (selectedWeek.ds_thoi_khoa_bieu?.length ?? 0) === 0) {
    const upcomingWithClasses = weeks.find((w) => {
      const end = parseVnDate(w.ngay_ket_thuc);
      return end && end >= today && (w.ds_thoi_khoa_bieu?.length ?? 0) > 0;
    });
    selectedWeek = upcomingWithClasses ?? weeks.find((w) => (w.ds_thoi_khoa_bieu?.length ?? 0) > 0) ?? selectedWeek;
  }

  const rawItems = selectedWeek?.ds_thoi_khoa_bieu ?? [];
  const weekInfo = selectedWeek?.thong_tin_tuan ?? semesterLabel;

  const scheduleRows = rawItems.map((item) => {
    const startPeriod = item.tiet_bat_dau ?? 1;
    const endPeriod = startPeriod + Math.max(0, (item.so_tiet ?? 1) - 1);
    const dateStr = formatIsoDate(item.ngay_hoc);
    const ex = item.ma_mon ? examByCode.get(item.ma_mon.trim()) : undefined;

    return {
      studentCode: username,
      subjectCode: item.ma_mon ? sanitizeText(item.ma_mon) : null,
      groupCode: item.ma_nhom ? sanitizeText(item.ma_nhom) : null,
      subjectName: sanitizeText(item.ten_mon || "Học phần TVU"),
      dayOfWeek: `${thuLabel(item.thu_kieu_so)}${dateStr ? ` (${dateStr})` : ""}`,
      timeSlot: formatTvuPeriodRange(startPeriod, endPeriod, tietMap),
      room: sanitizeText(item.ma_phong || "Theo thông báo"),
      lecturer: item.ten_giang_vien ? sanitizeText(item.ten_giang_vien) : null,
      examDate: ex?.ngay_thi ? sanitizeText(ex.ngay_thi) : null,
      examTime: ex?.gio_bat_dau
        ? sanitizeText(`${ex.gio_bat_dau}${ex.so_phut ? ` (${ex.so_phut} phút)` : ""}`)
        : null,
      examRoom: ex?.ma_phong ? sanitizeText(ex.ma_phong) : null,
      note: sanitizeText(weekInfo),
    };
  });

  const existingCodes = new Set(scheduleRows.map((r) => r.subjectCode).filter(Boolean));
  for (const ex of payload.examData?.ds_lich_thi ?? []) {
    const code = ex.ma_mon?.trim();
    if (code && !existingCodes.has(code)) {
      scheduleRows.push({
        studentCode: username,
        subjectCode: sanitizeText(code),
        groupCode: null,
        subjectName: sanitizeText(ex.ten_mon || "Môn thi học kỳ"),
        dayOfWeek: "Lịch thi học kỳ",
        timeSlot: "Theo ca thi",
        room: sanitizeText(ex.ma_phong || "Phòng thi"),
        lecturer: null,
        examDate: ex.ngay_thi ? sanitizeText(ex.ngay_thi) : null,
        examTime: ex.gio_bat_dau
          ? sanitizeText(`${ex.gio_bat_dau}${ex.so_phut ? ` (${ex.so_phut} phút)` : ""}`)
          : null,
        examRoom: ex.ma_phong ? sanitizeText(ex.ma_phong) : null,
        note: ex.hinh_thuc_thi ? sanitizeText(`Hình thức thi: ${ex.hinh_thuc_thi}`) : semesterLabel,
      });
    }
  }

  const tuitionList = extractTuition(payload.tuitionData);
  const rawTuitionRows =
    (payload.tuitionData?.ds_hoc_phi_hoc_ky as Record<string, unknown>[] | undefined) ??
    (payload.tuitionData?.ds_phai_thu as Record<string, unknown>[] | undefined) ??
    [];
  // Cộng có dấu (vì có học kỳ đóng thừa số âm bù cho kỳ trước), sau đó mới chặn tối thiểu 0
  const signedDebtSum = rawTuitionRows.reduce((sum, r) => sum + parseMoneyNumber(r.con_no ?? 0), 0);
  const totalDebt = Math.max(0, signedDebtSum);

  const cachedData: TvuCachedData = {
    weekInfo,
    subjects: extractSubjects(payload.gradesData),
    tuition: tuitionList,
    totalDebt,
    totalDebtFormatted: formatMoney(totalDebt),
    schoolNotices: extractNotices(payload.noticesData),
  };

  const matchedMember = await prisma.member.findUnique({
    where: { studentCode: username },
    select: { id: true, fullName: true },
  });
  const studentName = matchedMember?.fullName || payload.studentDisplayName || username;

  await prisma.$transaction(async (tx) => {
    await tx.classSchedule.deleteMany({ where: { studentCode: username } });
    if (scheduleRows.length > 0) {
      await tx.classSchedule.createMany({ data: scheduleRows });
    }
    if (options?.remember !== false && options?.passwordToSave) {
      const encryptedPassword = encryptSecret(options.passwordToSave);
      await tx.tvuAccount.upsert({
        where: { userId: actor.id },
        update: {
          tvuUsername: username,
          encryptedPassword,
          studentName,
          semesterLabel,
          cachedData: cachedData as unknown as Prisma.InputJsonValue,
          lastSyncedAt: new Date(),
        },
        create: {
          userId: actor.id,
          tvuUsername: username,
          encryptedPassword,
          studentName,
          semesterLabel,
          cachedData: cachedData as unknown as Prisma.InputJsonValue,
          lastSyncedAt: new Date(),
        },
      });
    }
  });

  await audit(actor.id, "TVU_SCHEDULE_SYNC", "ClassSchedule", matchedMember?.id, {
    studentCode: username,
    semester: semesterLabel,
    weekInfo,
    importedCount: scheduleRows.length,
    savedAccount: Boolean(options?.remember !== false && options?.passwordToSave),
  });

  return {
    studentCode: username,
    studentName,
    memberId: matchedMember?.id ?? null,
    semester: semesterLabel,
    weekInfo,
    count: scheduleRows.length,
    items: scheduleRows,
    cachedData,
    saved: Boolean(options?.remember !== false && options?.passwordToSave),
  };
}

/**
 * Tự động dùng tài khoản TVU đã lưu mã hóa của sinh viên để làm mới dữ liệu (không hỏi lại mật khẩu).
 */
export async function syncUsingSavedTvuAccount(actor: SessionUser) {
  const saved = await prisma.tvuAccount.findUnique({ where: { userId: actor.id } });
  if (!saved) {
    throw new HttpError(404, "Chưa có tài khoản ttsv.tvu.edu.vn được lưu.");
  }
  const password = decryptSecret(saved.encryptedPassword);
  return syncScheduleFromTvuPortal(saved.tvuUsername, password, actor, true);
}

/**
 * Đăng nhập vào https://ttsv.tvu.edu.vn và tự động lấy đủ 5 nhóm dữ liệu:
 * Thời khóa biểu tuần (/#/tkb-tuan), Lịch thi, Danh sách môn học/Điểm, Học phí & Thông báo nhà trường.
 */
export async function syncScheduleFromTvuPortal(
  rawUsername: string,
  rawPassword: string,
  actor: SessionUser,
  remember = true,
) {
  const username = normalizeStudentCode(rawUsername.trim()) ?? rawUsername.trim();
  if (!username || !rawPassword) {
    throw new HttpError(400, "Vui lòng nhập đầy đủ Mã số sinh viên và mật khẩu ttsv.tvu.edu.vn.");
  }

  let activeBase = API_BASES[0];
  let accessToken = "";
  let studentDisplayName = "";
  let networkError = false;

  for (const base of API_BASES) {
    try {
      const formBody = new URLSearchParams({
        username,
        password: rawPassword,
        grant_type: "password",
      }).toString();

      const res = await fetchWithTimeout(`${base}/auth/login`, {
        method: "POST",
        headers: {
          ...COMMON_HEADERS,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formBody,
      });

      if (res.status === 404) continue;

      const text = await res.text();
      if (/captcha|turnstile|recaptcha|cf-chl/i.test(text)) {
        throw new HttpError(
          503,
          "Cổng ttsv.tvu.edu.vn hiện yêu cầu xác minh trực tiếp trên trình duyệt. Vui lòng mở https://ttsv.tvu.edu.vn/#/tkb-tuan.",
        );
      }

      let json: Record<string, unknown> = {};
      try {
        json = JSON.parse(text);
      } catch {
        continue;
      }

      if (!res.ok || !json.access_token) {
        const msg =
          typeof json.message === "string"
            ? json.message
            : typeof json.error_description === "string"
              ? json.error_description
              : "Sai Mã số sinh viên hoặc mật khẩu trên cổng ttsv.tvu.edu.vn.";
        throw new HttpError(401, msg);
      }

      activeBase = base;
      accessToken = String(json.access_token);
      studentDisplayName = typeof json.name === "string" ? json.name : username;
      networkError = false;
      break;
    } catch (err) {
      if (err instanceof HttpError) throw err;
      networkError = true;
    }
  }

  if (!accessToken) {
    if (networkError) {
      throw new HttpError(
        504,
        "Máy chủ https://ttsv.tvu.edu.vn hiện không phản hồi kết nối từ đám mây (cổng trường có thể chỉ mở cho mạng nội địa Việt Nam hoặc đang bảo trì). Bạn hãy thử khi chạy trên máy cá nhân mạng Việt Nam.",
      );
    }
    throw new HttpError(401, "Không thể đăng nhập vào ttsv.tvu.edu.vn. Vui lòng kiểm tra lại MSSV và mật khẩu.");
  }

  const authHeaders = {
    ...COMMON_HEADERS,
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  };

  const hkRes = await fetchWithTimeout(`${activeBase}/sch/w-locdshockytkbuser`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      filter: { is_tieng_anh: null },
      additional: {
        paging: { limit: 100, page: 1 },
        ordering: [{ name: "hoc_ky", order_type: 1 }],
      },
    }),
  }).catch(() => null);

  const hkJson = (await hkRes?.json().catch(() => ({}))) as {
    data?: {
      hoc_ky_theo_ngay_hien_tai?: number;
      ds_hoc_ky?: { hoc_ky: number; ten_hoc_ky?: string }[];
    };
  };

  const currentHocKy =
    hkJson.data?.hoc_ky_theo_ngay_hien_tai ??
    hkJson.data?.ds_hoc_ky?.[0]?.hoc_ky;

  const semesterLabel =
    hkJson.data?.ds_hoc_ky?.find((h) => h.hoc_ky === currentHocKy)?.ten_hoc_ky ??
    (currentHocKy ? `Học kỳ ${currentHocKy}` : "Học kỳ hiện tại");

  if (!currentHocKy) {
    throw new HttpError(422, "Đã đăng nhập vào ttsv.tvu.edu.vn nhưng chưa tìm thấy học kỳ thời khóa biểu.");
  }

  // Lấy đồng thời 5 nhóm dữ liệu từ ttsv.tvu.edu.vn: TKB tuần, Lịch thi, Môn học/Điểm, Học phí & Thông báo
  const [tkbRes, examRes, gradesRes, tuitionRes, noticesRes] = await Promise.all([
    fetchWithTimeout(`${activeBase}/sch/w-locdstkbtuanusertheohocky`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        filter: { hoc_ky: currentHocKy, ten_hoc_ky: "" },
        additional: { paging: { limit: 100, page: 1 }, ordering: [{ name: null, order_type: null }] },
      }),
    }),
    fetchWithTimeout(`${activeBase}/epm/w-locdslichthisvtheohocky`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        filter: { hoc_ky: currentHocKy },
        additional: { paging: { limit: 100, page: 1 }, ordering: [{ name: null, order_type: null }] },
      }),
    }).catch(() => null),
    fetchWithTimeout(`${activeBase}/srm/w-locdsdiemsinhvien`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        filter: { hien_thi_mon_theo_hkdk: false },
        additional: { paging: { limit: 200, page: 1 }, ordering: [{ name: null, order_type: null }] },
      }),
    }).catch(() => null),
    fetchWithTimeout(`${activeBase}/rms/w-locdstonghophocphisv`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({}),
    }).catch(() => null),
    fetchWithTimeout(`${activeBase}/web/w-locdsthongbao`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        filter: { id: null, is_hien_thi: true },
        additional: { paging: { limit: 10, page: 1 }, ordering: [{ name: "ngay_dang", order_type: 1 }] },
      }),
    }).catch(() => null),
  ]);

  const [tkbJson, examJson, gradesJson, tuitionJson, noticesJson] = await Promise.all([
    tkbRes.json().catch(() => ({})) as Promise<{ data?: TvuRawPayloads["tkbData"] }>,
    examRes?.json().catch(() => ({})) as Promise<{ data?: TvuRawPayloads["examData"] } | undefined>,
    gradesRes?.json().catch(() => ({})) as Promise<{ data?: Record<string, unknown> } | undefined>,
    tuitionRes?.json().catch(() => ({})) as Promise<{ data?: Record<string, unknown> } | undefined>,
    noticesRes?.json().catch(() => ({})) as Promise<{ data?: Record<string, unknown> } | undefined>,
  ]);

  return saveParsedTvuSchedule(
    username,
    {
      studentDisplayName,
      semesterLabel,
      tkbData: tkbJson?.data,
      examData: examJson?.data,
      gradesData: gradesJson?.data,
      tuitionData: tuitionJson?.data,
      noticesData: noticesJson?.data,
    },
    actor,
    { passwordToSave: rawPassword, remember },
  );
}
