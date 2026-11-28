import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  answerChatQuestion,
  createScheduleItem,
  getSchedulesForStudent,
  scheduleInput,
} from "@/lib/services/ai-assistant";
import { makeUser, resetDb } from "./helpers";

beforeEach(resetDb);

describe("Trợ lý AI Học vụ & Lịch học theo hồ sơ sinh viên", () => {
  it("tự động nạp dữ liệu từ file có sẵn của Quản trị viên và trả lời lịch học, phòng học, lịch thi", async () => {
    const studentUser = await makeUser("MEMBER", true);
    const member = await prisma.member.findUniqueOrThrow({ where: { userId: studentUser.id } });
    await prisma.member.update({ where: { id: member.id }, data: { studentCode: "119526039", fullName: "Đặng Thành Tới" } });

    const resSchedule = await answerChatQuestion("Xem lịch học và phòng học của tôi", [], studentUser);
    expect(resSchedule.reply).toContain("C71.201");
    expect(resSchedule.reply).toContain("Nhập môn Trí tuệ Nhân tạo");
    expect(resSchedule.navigateTo).toBe(`/thanh-vien/${member.id}#lich-hoc`);

    const resExam = await answerChatQuestion("Lịch thi và phòng thi học kỳ này", [], studentUser);
    expect(resExam.reply).toContain("12/01/2027");
    expect(resExam.reply).toContain("C71.301");
  });

  it("hỗ trợ lệnh mở trực tiếp trang thông tin của sinh viên để xem lịch học và phân biệt lịch riêng theo MSSV", async () => {
    const admin = await makeUser("ADMIN");
    const sv1 = await makeUser("MEMBER", true);
    const sv2 = await makeUser("MEMBER", true);
    const m1 = await prisma.member.findUniqueOrThrow({ where: { userId: sv1.id } });
    const m2 = await prisma.member.findUniqueOrThrow({ where: { userId: sv2.id } });
    await prisma.member.update({ where: { id: m1.id }, data: { studentCode: "119526003", fullName: "Nguyễn Thành Đồng" } });
    await prisma.member.update({ where: { id: m2.id }, data: { studentCode: "119526004", fullName: "Nguyễn Hoàng Hải" } });

    await createScheduleItem(
      scheduleInput.parse({
        studentCode: "119526003",
        subjectCode: "AI999",
        subjectName: "Nghiên cứu chuyên sâu AI",
        dayOfWeek: "Thứ 7",
        timeSlot: "08:00 - 10:30",
        room: "Lab C71.501",
      }),
      admin,
    );

    const list1 = await getSchedulesForStudent("119526003");
    const list2 = await getSchedulesForStudent("119526004");
    expect(list1.some((s) => s.room === "Lab C71.501")).toBe(true);
    expect(list2.some((s) => s.room === "Lab C71.501")).toBe(false);

    const navRes = await answerChatQuestion("Mở trang thông tin của tôi xem lịch học", [], sv1);
    expect(navRes.autoNavigate).toBe(true);
    expect(navRes.navigateTo).toBe(`/thanh-vien/${m1.id}#lich-hoc`);
    expect(navRes.reply).toContain("Lab C71.501");
  });
});
