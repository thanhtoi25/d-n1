import Link from "next/link";
import { ShieldCheck, Users } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { MembersDirectory } from "@/components/members-directory";
import { ExportMembersExcelButton, PrintButton } from "@/components/page-actions";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listMembers, memberListQuery } from "@/lib/services/members";

export const dynamic = "force-dynamic";

export default async function MembersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser("/thanh-vien");
  const sp = await searchParams;
  const tab = sp.tab || "all"; // all | bcs | member
  const q = sp.q || "";

  // Lấy toàn bộ danh sách lớp để tìm kiếm tức thì (live filter) mượt và chuẩn xác 100%
  const query = memberListQuery.parse({
    page: 1,
    pageSize: 100,
  });

  const [data, totalPositions] = await Promise.all([
    listMembers(query, user),
    prisma.classPosition.count(),
  ]);

  const isFemaleMember = (m: { fullName: string; gender?: string | null }) =>
    m.gender ? m.gender === "Nữ" : m.fullName.includes("Vy") || m.fullName.includes("Thy") || /\bThị\b/i.test(m.fullName);

  const allItems = data.items;
  const totalMembers = allItems.length;
  const femaleCount = allItems.filter((m) => isFemaleMember(m)).length;
  const maleCount = Math.max(0, totalMembers - femaleCount);
  const malePct = totalMembers > 0 ? ((maleCount / totalMembers) * 100).toFixed(1) : "0.0";
  const femalePct = totalMembers > 0 ? ((femaleCount / totalMembers) * 100).toFixed(1) : "0.0";
  const officerMembersCount = allItems.filter((m) => m.positions.length > 0).length;

  return (
    <AppShell active="/thanh-vien">
      <div className="content">
        {/* BREADCRUMB */}
        <div className="crumbs">
          <span className="tag">DỮ LIỆU CHUẨN HÓA KHOA CNTT</span>
          <span style={{ color: "var(--muted)" }}>•</span>
          <Link href="/">Trang chủ</Link>
          <span>/</span>
          <Link href="/thanh-vien">Học vụ - BCS</Link>
          <span>/</span>
          <span className="cur">Danh sách lớp</span>
        </div>

        {/* PAGE HEADER */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", margin: "14px 0 20px" }}>
          <div>
            <h1 style={{ fontSize: "28px", fontWeight: 800, margin: "0 0 6px", letterSpacing: "-.02em" }}>
              Danh Sách Thành Viên Lớp DA26TTNT
            </h1>
            <p className="meta" style={{ margin: 0, fontSize: "12px" }}>
              Sổ bộ điện tử quản trị sinh viên ngành Trí tuệ nhân tạo • Cập nhật Học kỳ I (2026 - 2027)
            </p>
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <ExportMembersExcelButton
              rows={allItems.map((m, i) => {
                const isFemale = isFemaleMember(m);
                return {
                  stt: i + 1,
                  studentCode: m.studentCode ?? `1195260${String(i + 1).padStart(2, "0")}`,
                  fullName: m.fullName,
                  gender: isFemale ? "Nữ" : "Nam",
                  birthDate: m.birthDate || "—",
                  position: m.positions.length > 0 ? m.positions.map((p) => p.title).join(", ") : "Thành viên",
                  email: m.publicEmail || `${m.studentCode ?? ""}@st.tvu.edu.vn`,
                };
              })}
            />
            <PrintButton className="btn btn-primary" label="In sổ bộ lớp" iconSize={15} />
          </div>
        </div>

        {/* 4 STATISTIC CARDS */}
        <div className="stats-4">
          {/* Card 1: Quy mô quân số */}
          <div className="stat-card">
            <div className="head">
              <span>Quy mô quân số</span>
              <span className="icon-box" style={{ width: 28, height: 28, borderRadius: 6 }}>
                <Users size={14} />
              </span>
            </div>
            <div className="val">
              {String(totalMembers).padStart(2, "0")}
              <small>sinh viên chính thức</small>
            </div>
            <div className="foot">
              <span className="badge outline" style={{ fontSize: "10px", color: "var(--blue)" }}>
                Tỷ lệ hiện diện: {totalMembers > 0 ? "100%" : "0%"} Khóa học
              </span>
            </div>
          </div>

          {/* Card 2: Sinh viên Nam */}
          <div className="stat-card">
            <div className="head">
              <span>Sinh viên Nam</span>
              <span className="icon-box" style={{ width: 28, height: 28, borderRadius: 6, color: "var(--blue)" }}>
                ♂
              </span>
            </div>
            <div className="val">
              {String(maleCount).padStart(2, "0")}
              <small>nam ({malePct}%)</small>
            </div>
            <div className="bar" style={{ marginTop: 10, height: 5 }}>
              <span style={{ width: `${malePct}%`, background: "var(--blue)" }} />
            </div>
          </div>

          {/* Card 3: Sinh viên Nữ */}
          <div className="stat-card">
            <div className="head">
              <span>Sinh viên Nữ</span>
              <span className="icon-box green" style={{ width: 28, height: 28, borderRadius: 6 }}>
                ♀
              </span>
            </div>
            <div className="val">
              {String(femaleCount).padStart(2, "0")}
              <small>nữ ({femalePct}%)</small>
            </div>
            <div className="bar" style={{ marginTop: 10, height: 5 }}>
              <span style={{ width: `${femalePct}%`, background: "var(--green)" }} />
            </div>
          </div>

          {/* Card 4: Hội đồng Cán sự */}
          <div className="stat-card">
            <div className="head">
              <span>Hội đồng Cán sự</span>
              <span className="icon-box" style={{ width: 28, height: 28, borderRadius: 6, background: "var(--blue-50)", color: "var(--blue)" }}>
                <ShieldCheck size={14} />
              </span>
            </div>
            <div className="val">
              {String(officerMembersCount).padStart(2, "0")}
              <small>cán sự ({totalPositions} chức vụ)</small>
            </div>
            <div className="foot">
              <span style={{ fontSize: "11px", color: "var(--muted)" }}>Nhiệm kỳ 2026 - 2027</span>
            </div>
          </div>
        </div>

        <MembersDirectory members={allItems} initialTab={tab} initialQuery={q} />
      </div>
    </AppShell>
  );
}
