import { NextResponse } from "next/server";
import { HttpError, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { storage } from "@/lib/storage";
import { removeVietnameseTones } from "@/lib/utils";

function cleanKey(s: string) {
  return removeVietnameseTones(s)
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

function avatarKey(id: string, ext: string) {
  return `avatars/${id}.${ext}`;
}

export const POST = route("ADMIN", async (req, { user }) => {
  const form = await req.formData().catch(() => {
    throw new HttpError(400, "Yêu cầu phải là multipart/form-data.");
  });

  const rawFiles = form.getAll("files");
  const files: File[] = [];
  for (const item of rawFiles) {
    if (item instanceof File && item.size > 0) files.push(item);
  }

  if (files.length === 0) {
    throw new HttpError(400, "Vui lòng chọn ít nhất một tệp ảnh.");
  }

  const members = await prisma.member.findMany({
    select: { id: true, fullName: true, studentCode: true },
  });

  const nameMap = new Map<string, (typeof members)[number]>();
  const codeMap = new Map<string, (typeof members)[number]>();

  for (const m of members) {
    const kName = cleanKey(m.fullName);
    if (kName) nameMap.set(kName, m);
    if (m.studentCode) {
      const kCode = cleanKey(m.studentCode);
      if (kCode) codeMap.set(kCode, m);
    }
  }

  const matched: {
    memberId: string;
    fullName: string;
    studentCode: string | null;
    filename: string;
    avatarUrl: string;
  }[] = [];

  const unmatched: {
    filename: string;
    reason: string;
  }[] = [];

  for (const file of files) {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!/^(png|jpg|jpeg)$/.test(ext)) {
      unmatched.push({
        filename: file.name,
        reason: "Định dạng không hỗ trợ (chỉ nhận .png, .jpg, .jpeg)",
      });
      continue;
    }

    if (file.size > 5 * 1024 * 1024) {
      unmatched.push({
        filename: file.name,
        reason: "Dung lượng vượt quá 5 MB",
      });
      continue;
    }

    const lastDot = file.name.lastIndexOf(".");
    const baseName = lastDot > 0 ? file.name.slice(0, lastDot) : file.name;
    const key = cleanKey(baseName);

    const member = nameMap.get(key) || (codeMap.get(key) ?? null);
    if (!member) {
      unmatched.push({
        filename: file.name,
        reason: `Không khớp tên thành viên nào (tên file: "${baseName}")`,
      });
      continue;
    }

    try {
      const buf = Buffer.from(await file.arrayBuffer());
      const isPng = buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
      const isJpg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
      if (!isPng && !isJpg) {
        unmatched.push({
          filename: file.name,
          reason: "Tệp không phải ảnh PNG/JPEG chuẩn (ví dụ ảnh HEIC đổi đuôi)",
        });
        continue;
      }
      const mime = isPng ? "image/png" : "image/jpeg";
      let avatarUrl: string;
      if (process.env.VERCEL) {
        avatarUrl = `data:${mime};base64,${buf.toString("base64")}`;
      } else {
        try {
          await storage.put(avatarKey(member.id, ext), buf);
          avatarUrl = `/api/members/${member.id}/avatar?ext=${ext}&v=${Date.now()}`;
        } catch {
          avatarUrl = `data:${mime};base64,${buf.toString("base64")}`;
        }
      }
      await prisma.member.update({
        where: { id: member.id },
        data: { avatarUrl },
      });
      await audit(user.id, "MEMBER_AVATAR_UPDATE", "Member", member.id, {
        source: "batch",
        filename: file.name,
      });

      matched.push({
        memberId: member.id,
        fullName: member.fullName,
        studentCode: member.studentCode,
        filename: file.name,
        avatarUrl,
      });
    } catch (e) {
      unmatched.push({
        filename: file.name,
        reason: `Lỗi lưu trữ: ${e instanceof Error ? e.message : "không xác định"}`,
      });
    }
  }

  return NextResponse.json({
    data: {
      total: files.length,
      matchedCount: matched.length,
      unmatchedCount: unmatched.length,
      matched,
      unmatched,
    },
  });
});
