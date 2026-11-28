import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { HttpError, notFound, route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { storage, validateUpload } from "@/lib/storage";

type P = { id: string };

function avatarKey(id: string, ext: string) {
  if (!/^(png|jpg|jpeg)$/.test(ext)) throw notFound("Không tìm thấy ảnh đại diện.");
  return `avatars/${id}.${ext}`;
}

function detectImageMime(buf: Buffer, fallbackExt: string) {
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return fallbackExt === "png" ? "image/png" : "image/jpeg";
}

export const GET = route<P>("MEMBER", async (_req, { params }) => {
  const member = await prisma.member.findUnique({ where: { id: params.id }, select: { avatarUrl: true } });
  if (!member?.avatarUrl) throw notFound("Không tìm thấy ảnh đại diện.");
  if (member.avatarUrl.startsWith("data:")) {
    const comma = member.avatarUrl.indexOf(",");
    const header = member.avatarUrl.slice(5, comma);
    const mime = header.split(";")[0] || "image/jpeg";
    const buf = Buffer.from(member.avatarUrl.slice(comma + 1), "base64");
    return new NextResponse(new Uint8Array(buf), {
      headers: { "content-type": mime, "cache-control": "private, max-age=86400", "x-content-type-options": "nosniff" },
    });
  }
  const url = new URL(member.avatarUrl, "http://local");
  const ext = url.searchParams.get("ext") ?? "";
  const data = await storage.get(avatarKey(params.id, ext)).catch(() => null);
  if (!data) throw notFound("Không tìm thấy ảnh đại diện.");
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "content-type": detectImageMime(data, ext),
      "cache-control": "private, max-age=86400",
      "x-content-type-options": "nosniff",
    },
  });
});

export const POST = route<P>("MEMBER", async (req, { user, params }) => {
  const member = await prisma.member.findUnique({ where: { id: params.id }, select: { id: true, userId: true } });
  if (!member) throw notFound("Không tìm thấy thành viên.");
  if (user.role !== "ADMIN" && member.userId !== user.id) {
    throw new HttpError(403, "Bạn chỉ được đổi ảnh đại diện của chính mình.");
  }

  const form = await req.formData().catch(() => {
    throw new HttpError(400, "Yêu cầu phải là multipart/form-data.");
  });
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Thiếu ảnh tải lên.");
  const { buf, ext } = await validateUpload(file);
  if (!/^(png|jpg|jpeg)$/.test(ext)) throw new HttpError(415, "Ảnh đại diện chỉ hỗ trợ PNG hoặc JPEG.");
  if (buf.length > 5 * 1024 * 1024) throw new HttpError(413, "Ảnh đại diện vượt quá 5 MB.");

  const mime = detectImageMime(buf, ext);
  let avatarUrl: string;

  if (process.env.VERCEL) {
    avatarUrl = `data:${mime};base64,${buf.toString("base64")}`;
  } else {
    try {
      await storage.put(avatarKey(params.id, ext), buf);
      avatarUrl = `/api/members/${params.id}/avatar?ext=${ext}&v=${Date.now()}`;
    } catch {
      avatarUrl = `data:${mime};base64,${buf.toString("base64")}`;
    }
  }

  await prisma.member.update({ where: { id: params.id }, data: { avatarUrl } });
  await audit(user.id, "MEMBER_AVATAR_UPDATE", "Member", params.id);
  return NextResponse.json({ data: { avatarUrl } });
});
