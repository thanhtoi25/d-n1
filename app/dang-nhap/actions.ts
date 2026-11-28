"use server";
import { compare, hash, hashSync } from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { createSession, destroySession, safeNext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";
import { normalizeStudentCode, sanitizeText } from "@/lib/text";

// Hash giả để thời gian phản hồi không tiết lộ email có tồn tại hay không.
const DUMMY_HASH = hashSync("dummy-password-for-timing", 12);
const GENERIC_ERROR = "Email hoặc mật khẩu không đúng, hoặc tài khoản chưa kích hoạt.";

const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(8).max(200),
  next: z.string().optional(),
});

const registerSchema = z.object({
  displayName: z.string().trim().min(2, "Họ và tên tối thiểu 2 ký tự.").max(120, "Họ và tên quá dài.").transform(sanitizeText),
  studentCode: z.string().trim().max(30).optional().transform((v) => normalizeStudentCode(v)),
  email: z.email("Email không đúng định dạng.").max(254).transform((v) => v.trim().toLowerCase()),
  password: z.string().min(8, "Mật khẩu phải có ít nhất 8 ký tự.").max(200),
  confirmPassword: z.string().min(8, "Vui lòng nhập lại mật khẩu.").max(200),
  next: z.string().optional(),
});

export async function login(_: unknown, formData: FormData) {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Email hoặc mật khẩu không hợp lệ." };

  const email = parsed.data.email.trim().toLowerCase();
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  const ipKey = `login:ip:${ip}`;
  const accountKey = `login:acc:${email}`;

  const limited = await rateLimit(ipKey, 20, 15 * 60_000);
  const limitedAcc = await rateLimit(accountKey, 5, 15 * 60_000);
  if (!limited.ok || !limitedAcc.ok) {
    const wait = Math.max(limited.retryAfter, limitedAcc.retryAfter);
    return { error: `Quá nhiều lần thử. Vui lòng thử lại sau ${Math.ceil(wait / 60)} phút.` };
  }

  const user = await prisma.user.findUnique({ where: { email } });
  const valid = await compare(parsed.data.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid || user.status !== "ACTIVE") {
    await audit(user?.id ?? null, "LOGIN_FAILED", "User", user?.id, { ip });
    return { error: GENERIC_ERROR };
  }

  await resetRateLimit(accountKey);
  await createSession(user.id);
  await audit(user.id, "LOGIN", "User", user.id, { ip });
  redirect(safeNext(parsed.data.next));
}

export async function register(_: unknown, formData: FormData) {
  const raw = Object.fromEntries(formData);
  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Thông tin đăng ký không hợp lệ." };
  }

  const { displayName, studentCode, email, password, confirmPassword, next } = parsed.data;
  if (password !== confirmPassword) {
    return { error: "Mật khẩu nhập lại không khớp." };
  }

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  const limited = await rateLimit(`register:ip:${ip}`, 10, 15 * 60_000);
  if (!limited.ok) {
    return { error: `Quá nhiều yêu cầu tạo tài khoản. Vui lòng thử lại sau ${Math.ceil(limited.retryAfter / 60)} phút.` };
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    include: { member: { include: { positions: true } } },
  });

  if (existingUser && existingUser.status !== "INVITED") {
    return { error: "Email này đã được đăng ký tài khoản. Vui lòng chuyển sang Đăng nhập." };
  }

  // Tìm hồ sơ thành viên khớp theo MSSV (nếu nhập) hoặc khớp theo Email công khai trong danh sách lớp
  let matchedMember = null;
  if (studentCode) {
    matchedMember = await prisma.member.findUnique({
      where: { studentCode },
      include: { positions: true },
    });
    if (matchedMember?.userId && matchedMember.userId !== existingUser?.id) {
      return { error: `Mã số sinh viên ${studentCode} đã được liên kết với một tài khoản khác.` };
    }
  } else if (!existingUser?.member) {
    matchedMember = await prisma.member.findFirst({
      where: { publicEmail: { equals: email, mode: "insensitive" }, userId: null },
      include: { positions: true },
    });
  }

  const passwordHash = await hash(password, 12);
  let userId: string;

  if (existingUser && existingUser.status === "INVITED") {
    const hasOfficerPos =
      (existingUser.member?.positions.length ?? 0) > 0 || (matchedMember?.positions.length ?? 0) > 0;
    const updated = await prisma.user.update({
      where: { id: existingUser.id },
      data: {
        displayName,
        passwordHash,
        status: "ACTIVE",
        inviteTokenHash: null,
        inviteExpiresAt: null,
        ...(existingUser.role === "MEMBER" && hasOfficerPos ? { role: "CLASS_OFFICER" } : {}),
        ...(!existingUser.member && matchedMember ? { member: { connect: { id: matchedMember.id } } } : {}),
      },
    });
    userId = updated.id;
  } else {
    const initialRole = matchedMember && matchedMember.positions.length > 0 ? "CLASS_OFFICER" : "MEMBER";
    const created = await prisma.user.create({
      data: {
        email,
        displayName,
        passwordHash,
        role: initialRole,
        status: "ACTIVE",
        ...(matchedMember ? { member: { connect: { id: matchedMember.id } } } : {}),
      },
    });
    userId = created.id;
  }

  await audit(userId, "ACCOUNT_REGISTER", "User", userId, { ip, linkedMemberId: matchedMember?.id ?? null });
  await createSession(userId);
  redirect(safeNext(next));
}

export async function logout() {
  await destroySession();
  redirect("/dang-nhap");
}
