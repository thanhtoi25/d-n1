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

export type TvuTietInfo = {
  tiet?: number;
  gio_bat_dau?: string;
  gio_ket_thuc?: string;
};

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

export type TvuRawPayloads = {
  studentDisplayName?: string;
  semesterLabel?: string;
  tkbData?: {
    ds_tiet_trong_ngay?: TvuTietInfo[];
    ds_tuan_tkb?: TvuWeek[];
  };
  examData?: {
    ds_lich_thi?: TvuExamItem[];
  };
};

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

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 12_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function saveParsedTvuSchedule(
  rawUsername: string,
  payload: TvuRawPayloads,
  actor: SessionUser,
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
    const startClock = tietMap.get(startPeriod)?.gio_bat_dau;
    const endClock = tietMap.get(endPeriod)?.gio_ket_thuc;
    const clockRange = startClock && endClock ? ` (${startClock} - ${endClock})` : "";
    const dateStr = formatIsoDate(item.ngay_hoc);
    const ex = item.ma_mon ? examByCode.get(item.ma_mon.trim()) : undefined;

    return {
      studentCode: username,
      subjectCode: item.ma_mon ? sanitizeText(item.ma_mon) : null,
      groupCode: item.ma_nhom ? sanitizeText(item.ma_nhom) : null,
      subjectName: sanitizeText(item.ten_mon || "Học phần TVU"),
      dayOfWeek: `${thuLabel(item.thu_kieu_so)}${dateStr ? ` (${dateStr})` : ""}`,
      timeSlot: `Tiết ${startPeriod}–${endPeriod}${clockRange}`,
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

  await prisma.$transaction(async (tx) => {
    await tx.classSchedule.deleteMany({ where: { studentCode: username } });
    if (scheduleRows.length > 0) {
      await tx.classSchedule.createMany({ data: scheduleRows });
    }
  });

  const matchedMember = await prisma.member.findUnique({
    where: { studentCode: username },
    select: { id: true, fullName: true },
  });

  await audit(actor.id, "TVU_SCHEDULE_SYNC", "ClassSchedule", matchedMember?.id, {
    studentCode: username,
    semester: semesterLabel,
    weekInfo,
    importedCount: scheduleRows.length,
  });

  return {
    studentCode: username,
    studentName: matchedMember?.fullName || payload.studentDisplayName || username,
    memberId: matchedMember?.id ?? null,
    semester: semesterLabel,
    weekInfo,
    count: scheduleRows.length,
    items: scheduleRows,
  };
}

/**
 * Đăng nhập một lần vào https://ttsv.tvu.edu.vn để đọc trang /#/tkb-tuan và lịch thi.
 * Không lưu mật khẩu hay token của sinh viên.
 */
export async function syncScheduleFromTvuPortal(
  rawUsername: string,
  rawPassword: string,
  actor: SessionUser,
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
        "Máy chủ https://ttsv.tvu.edu.vn hiện không phản hồi kết nối từ đám mây (cổng trường có thể chỉ mở cho mạng nội địa Việt Nam hoặc đang bảo trì). Bạn hãy thử khi chạy trên máy cá nhân mạng Việt Nam hoặc tải file Excel TKB lên mục Quản trị.",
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

  const [tkbRes, examRes] = await Promise.all([
    fetchWithTimeout(`${activeBase}/sch/w-locdstkbtuanusertheohocky`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        filter: { hoc_ky: currentHocKy, ten_hoc_ky: "" },
        additional: {
          paging: { limit: 100, page: 1 },
          ordering: [{ name: null, order_type: null }],
        },
      }),
    }),
    fetchWithTimeout(`${activeBase}/epm/w-locdslichthisvtheohocky`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        filter: { hoc_ky: currentHocKy },
        additional: {
          paging: { limit: 100, page: 1 },
          ordering: [{ name: null, order_type: null }],
        },
      }),
    }).catch(() => null),
  ]);

  const tkbJson = (await tkbRes.json().catch(() => ({}))) as { data?: TvuRawPayloads["tkbData"] };
  const examJson = (await examRes?.json().catch(() => ({}))) as { data?: TvuRawPayloads["examData"] };

  return saveParsedTvuSchedule(
    username,
    {
      studentDisplayName,
      semesterLabel,
      tkbData: tkbJson.data,
      examData: examJson.data,
    },
    actor,
  );
}
