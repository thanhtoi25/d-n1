import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  answerChatQuestion,
  createScheduleItem,
  getSchedulesForStudent,
  scheduleInput,
} from "@/lib/services/ai-assistant";
import { saveParsedTvuSchedule } from "@/lib/services/tvu-portal";
import { makeUser, resetDb } from "./helpers";

beforeEach(resetDb);

describe("Trợ lý AI Học vụ & kết nối ttsv.tvu.edu.vn/#/tkb-tuan", () => {
  it("không tự bịa lịch học khi chưa có dữ liệu, mà hỏi sự đồng ý truy cập ttsv.tvu.edu.vn/#/tkb-tuan", async () => {
    const studentUser = await makeUser("MEMBER", true);
    const member = await prisma.member.findUniqueOrThrow({ where: { userId: studentUser.id } });
    await prisma.member.update({ where: { id: member.id }, data: { studentCode: "119526039", fullName: "Đặng Thành Tới" } });

    const res = await answerChatQuestion("Xem lịch học và phòng học của tôi", [], studentUser);
    expect(res.requestTvuAuth).toBe(true);
    expect(res.defaultTvuUser).toBe("119526039");
    expect(res.reply).toContain("ttsv.tvu.edu.vn/#/tkb-tuan");
  });

  it("lưu đúng dữ liệu thời khóa biểu tuần từ ttsv.tvu.edu.vn/#/tkb-tuan và trả lời đúng phòng học cho từng MSSV", async () => {
    const sv1 = await makeUser("MEMBER", true);
    const sv2 = await makeUser("MEMBER", true);
    const m1 = await prisma.member.findUniqueOrThrow({ where: { userId: sv1.id } });
    const m2 = await prisma.member.findUniqueOrThrow({ where: { userId: sv2.id } });
    await prisma.member.update({ where: { id: m1.id }, data: { studentCode: "119526039", fullName: "Đặng Thành Tới" } });
    await prisma.member.update({ where: { id: m2.id }, data: { studentCode: "119526004", fullName: "Nguyễn Hoàng Hải" } });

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
        examData: {
          ds_lich_thi: [
            {
              ma_mon: "220101",
              ten_mon: "Nhập môn Trí tuệ nhân tạo",
              ngay_thi: "15/01/2027",
              gio_bat_dau: "07:30",
              so_phut: 90,
              ma_phong: "C71.302",
            },
          ],
        },
      },
      sv1,
    );

    // SV1 đã đồng bộ nên xem được ngay phòng B21.204 & phòng thi C71.302
    const list1 = await getSchedulesForStudent("119526039");
    const list2 = await getSchedulesForStudent("119526004");
    expect(list1.some((s) => s.room === "B21.204")).toBe(true);
    expect(list2).toHaveLength(0);

    const chat1 = await answerChatQuestion("Mở trang thông tin của tôi xem lịch học", [], sv1);
    expect(chat1.requestTvuAuth).toBeFalsy();
    expect(chat1.autoNavigate).toBe(true);
    expect(chat1.navigateTo).toBe(`/thanh-vien/${m1.id}#lich-hoc`);
    expect(chat1.reply).toContain("B21.204");

    // Admin cũng có thể thêm lịch chung cho cả lớp từ file
    const admin = await makeUser("ADMIN");
    await createScheduleItem(
      scheduleInput.parse({
        studentCode: null,
        subjectName: "Sinh hoạt lớp DA26TTNT",
        dayOfWeek: "Thứ 6",
        timeSlot: "15:00 - 16:30",
        room: "C71.101",
      }),
      admin,
    );
    const list2After = await getSchedulesForStudent("119526004");
    expect(list2After.some((s) => s.room === "C71.101")).toBe(true);
  });
});
