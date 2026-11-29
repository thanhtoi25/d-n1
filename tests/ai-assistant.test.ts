import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { answerChatQuestion, getSchedulesForStudent } from "@/lib/services/ai-assistant";
import { decryptSecret, decodeTvuRoom, encryptSecret, formatTvuPeriodRange, saveParsedTvuSchedule } from "@/lib/services/tvu-portal";
import { makeUser, resetDb } from "./helpers";

beforeEach(resetDb);

describe("Trợ lý AI Học vụ & lưu mã hóa tài khoản ttsv.tvu.edu.vn", () => {
  it("mã hóa AES-256-GCM, giải mã phòng TVU (B31.103) và giờ tiết chuẩn (1-4: 07:00-10:40, 6-9: 13:00-16:40)", () => {
    const enc = encryptSecret("mat-khau-bi-mat-123");
    expect(enc).not.toContain("mat-khau-bi-mat-123");
    expect(decryptSecret(enc)).toBe("mat-khau-bi-mat-123");
    expect(decodeTvuRoom("B31.103")).toBe("B31.103 (Tòa B3, Khu 1, Lầu 1, Phòng 3)");
    expect(formatTvuPeriodRange(1, 4)).toBe("Tiết 1–4 (07:00 - 10:40)");
    expect(formatTvuPeriodRange(6, 9)).toBe("Tiết 6–9 (13:00 - 16:40)");
  });

  it("hỏi tài khoản TVU ở lần đầu, sau khi lưu thì tự động trả lời TKB, Môn học, Học phí, Thông báo mà không hỏi lại", async () => {
    const sv = await makeUser("MEMBER", true);
    const member = await prisma.member.findUniqueOrThrow({ where: { userId: sv.id } });
    await prisma.member.update({ where: { id: member.id }, data: { studentCode: "119526039", fullName: "Đặng Thành Tới" } });

    // Lần đầu chưa lưu tài khoản -> hỏi nhập tài khoản TVU
    const firstAsk = await answerChatQuestion("Xem lịch học và phòng học của tôi", [], sv);
    expect(firstAsk.requestTvuAuth).toBe(true);

    // Lưu đồng bộ từ ttsv.tvu.edu.vn (có remember = true)
    await saveParsedTvuSchedule(
      "119526039",
      {
        studentDisplayName: "Đặng Thành Tới",
        semesterLabel: "Học kỳ 1 - Năm học 2026 - 2027",
        tkbData: {
          ds_tiet_trong_ngay: [
            { tiet: 1, gio_bat_dau: "07:00", gio_ket_thuc: "07:50" },
            { tiet: 4, gio_bat_dau: "09:45", gio_ket_thuc: "10:35" },
          ],
          ds_tuan_tkb: [
            {
              tuan_hoc_ky: 12,
              thong_tin_tuan: "Tuần 12 [23/11/2026 - 29/11/2026]",
              ngay_bat_dau: "23/11/2026",
              ngay_ket_thuc: "29/11/2026",
              ds_thoi_khoa_bieu: [
                {
                  ma_mon: "220101",
                  ten_mon: "Nhập môn Trí tuệ nhân tạo",
                  ma_nhom: "01",
                  thu_kieu_so: 2,
                  tiet_bat_dau: 1,
                  so_tiet: 4,
                  ma_phong: "B21.204",
                  ten_giang_vien: "Võ Thành C",
                  ngay_hoc: "2026-11-23T00:00:00",
                },
              ],
            },
          ],
        },
        gradesData: {
          ds_diem_hocky: [
            {
              ds_diem_mon_hoc: [
                { ma_mon: "220101", ten_mon: "Nhập môn Trí tuệ nhân tạo", so_tin_chi: 3, diem_tk: 8.8, diem_tk_chu: "A" },
              ],
            },
          ],
        },
        tuitionData: {
          ds_hoc_phi_hoc_ky: [
            { ten_hoc_ky: "HK3 2024-2025", phai_thu: 3005000, da_thu: 0, con_no: 3005000 },
            { ten_hoc_ky: "HK1 2025-2026", phai_thu: 11900000, da_thu: 14905000, con_no: -3005000 },
            { ten_hoc_ky: "HK3 2025-2026", phai_thu: 2000000, da_thu: 0, con_no: 2000000 },
          ],
        },
        noticesData: {
          ds_bai_viet: [
            { tieu_de: "Thông báo đăng ký học phần HK2", ngay_dang: "2026-11-28T00:00:00" },
          ],
        },
      },
      sv,
      { passwordToSave: "sample-pass-123", remember: true },
    );

    // Lần sau hỏi lịch học, môn học, học phí, thông báo -> KHÔNG hỏi lại tài khoản!
    const list1 = await getSchedulesForStudent("119526039");
    expect(list1.some((s) => s.room === "B21.204")).toBe(true);

    const resSubjects = await answerChatQuestion("Danh sách môn học của tôi", [], sv);
    expect(resSubjects.requestTvuAuth).toBeFalsy();
    expect(resSubjects.reply).toContain("Nhập môn Trí tuệ nhân tạo");

    const resTuition = await answerChatQuestion("Còn thiếu tiền trường bao nhiêu vậy", [], sv);
    expect(resTuition.requestTvuAuth).toBeFalsy();
    expect(resTuition.reply).toContain("2.000.000");
    expect(resTuition.reply).not.toContain("3.005.000");

    const resNotice = await answerChatQuestion("Thông báo mới nhất từ ban quản trị", [], sv);
    expect(resNotice.reply).toContain("Thông báo đăng ký học phần HK2");

    // Khi muốn kiểm tra tài khoản khác -> gõ "Đổi tài khoản TVU" mới hiện khung đổi tài khoản
    const resSwitch = await answerChatQuestion("Đổi tài khoản TVU để kiểm tra tài khoản khác", [], sv);
    expect(resSwitch.requestTvuAuth).toBe(true);
  });
});
