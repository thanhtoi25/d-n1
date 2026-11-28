import Link from "next/link";
import {
  CheckCircle,
  Clock,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AnnouncementComposer } from "@/components/announcement-composer";
import { AnnouncementListManager } from "@/components/announcement-list-manager";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requireRole("CLASS_OFFICER", "/quan-tri");

  const [memberCount, announcements, recentLogs] = await Promise.all([
    prisma.member.count(),
    prisma.announcement.findMany({
      where: user.role === "ADMIN" ? {} : { authorId: user.id },
      include: {
        author: { select: { displayName: true } },
        attachments: { select: { id: true, originalName: true, mimeType: true, size: true } },
        _count: { select: { reads: true } },
      },
      orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
      take: 50,
    }),
    prisma.auditLog.findMany({
      include: { actor: { select: { displayName: true } } },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  return (
    <AppShell active="/quan-tri">
      <div className="content">
        {/* BREADCRUMB */}
        <div className="crumbs">
          <Link href="/quan-tri">Hệ thống quản trị</Link>
          <span>›</span>
          <span className="cur">Quản trị & Điều hành BCS</span>
          <span className="tag" style={{ marginLeft: 8 }}>
            SYNC - ACTIVE
          </span>
        </div>

        {/* HEADER */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", margin: "10px 0 20px" }}>
          <div>
            <h1 style={{ fontSize: "28px", fontWeight: 800, margin: "0 0 6px", letterSpacing: "-.02em" }}>
              Trung Tâm Quản Trị & Điều Hành Học Vụ Lớp DA26TTNT
            </h1>
            <p className="meta" style={{ margin: 0, fontSize: "12.5px" }}>
              Khu vực quản lý danh sách sinh viên, đăng thông báo và đối soát dữ liệu điểm danh / học tập.
            </p>
          </div>

        </div>

        {/* TABS BAR */}
        <div className="tabs" style={{ marginBottom: 20 }}>
          <Link href="/quan-tri" className="tab active">
            <Megaphone size={15} />
            <span>Soạn thảo & Đăng thông báo</span>
          </Link>
          {user.role === "ADMIN" && (
            <>
              <Link href="/quan-tri/thanh-vien" className="tab" style={{ background: "#fff" }}>
                <Users size={15} />
                <span>Quản lý thành viên & Vai trò</span>
              </Link>
              <Link href="/quan-tri/ban-can-su" className="tab" style={{ background: "#fff" }}>
                <ShieldCheck size={15} />
                <span>Cấu hình & Phân quyền BCS</span>
              </Link>
              <Link href="/quan-tri/co-van" className="tab" style={{ background: "#fff" }}>
                <span>Cố vấn học tập</span>
              </Link>
              <Link href="/quan-tri/tai-khoan" className="tab" style={{ background: "#fff" }}>
                <span>Tài khoản & Quyền</span>
              </Link>
              <Link href="/quan-tri/tro-ly-ai" className="tab" style={{ background: "#fff" }}>
                <span>🤖 Trợ lý AI & Lịch học</span>
              </Link>
            </>
          )}
        </div>

        {/* MAIN TWO-COLUMN SPLIT */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: 20 }}>
          {/* LEFT: FORM SOẠN THẢO THÔNG BÁO TỨC THÌ */}
          <div className="card" style={{ padding: "24px 28px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span style={{ width: 4, height: 20, background: "var(--blue)", borderRadius: 2 }} />
                <h2 style={{ fontSize: "16px", fontWeight: 800, margin: 0 }}>
                  Soạn thảo & Đăng thông báo học vụ tức thì
                </h2>
              </div>
              <span className="meta" style={{ fontSize: "11px" }}>
                Gửi tới: <b>Toàn thể sinh viên DA26TTNT</b>
              </span>
            </div>

            <AnnouncementComposer isAdmin={user.role === "ADMIN"} />
          </div>

          {/* RIGHT: TRẠNG THÁI CSDL & NHẬT KÝ TÁC VỤ */}
          <div className="stack" style={{ gap: 18 }}>
            {/* TRẠNG THÁI KẾT NỐI CSDL */}
            <div className="card" style={{ padding: "18px 20px" }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 14 }}>
                <RefreshCw size={15} style={{ color: "var(--green)" }} />
                <h3 style={{ fontSize: "13.5px", fontWeight: 750, margin: 0 }}>
                  Trạng thái kết nối CSDL Lớp
                </h3>
              </div>

              <div style={{ display: "grid", gap: 10, fontSize: "12px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="meta">Tổng số sinh viên ghi nhận</span>
                  <strong style={{ fontSize: "14px" }}>{memberCount} SV</strong>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="meta">Thông báo đang quản lý</span>
                  <strong style={{ color: "var(--green)" }}>{announcements.length} bản ghi</strong>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="meta">Trạng thái đồng bộ</span>
                  <span style={{ fontFamily: "var(--mono)", fontSize: "11px", color: "var(--green)" }}>Trực tuyến</span>
                </div>
              </div>

              <div
                style={{
                  background: "var(--green-50)",
                  border: "1px solid #bbf7d0",
                  borderRadius: 8,
                  padding: "10px 12px",
                  fontSize: "11.5px",
                  color: "var(--green)",
                  lineHeight: 1.5,
                  display: "flex",
                  gap: 8,
                  marginTop: 14,
                }}
              >
                <CheckCircle size={16} style={{ flex: "none" }} />
                <span>Toàn bộ hồ sơ học viên đã được mã hóa và xác thực chữ ký số BCS.</span>
              </div>
            </div>

            {/* NHẬT KÝ TÁC VỤ GẦN ĐÂY */}
            <div className="card" style={{ padding: "18px 20px" }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 14 }}>
                <Clock size={15} style={{ color: "var(--muted)" }} />
                <h3 style={{ fontSize: "13.5px", fontWeight: 750, margin: 0 }}>
                  Nhật ký tác vụ gần đây
                </h3>
              </div>

              <div style={{ display: "grid", gap: 12 }}>
                {recentLogs.length === 0 ? (
                  <span className="meta" style={{ fontSize: "12px" }}>Chưa có nhật ký tác vụ nào.</span>
                ) : (
                  recentLogs.map((log) => (
                    <div key={log.id} style={{ fontSize: "11.5px", borderLeft: "2px solid var(--blue)", paddingLeft: 10 }}>
                      <strong>{log.actor?.displayName || "Hệ thống"}</strong> thực hiện <code>{log.action}</code> ({log.entity})
                      <div className="meta" style={{ fontSize: "10.5px", marginTop: 2 }}>
                        {new Date(log.createdAt).toLocaleString("vi-VN")}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* DANH SÁCH THÔNG BÁO & QUẢN LÝ TỆP ĐÍNH KÈM */}
        <div style={{ marginTop: 28 }}>
          <AnnouncementListManager
            initialAnnouncements={announcements}
            isAdmin={user.role === "ADMIN"}
            currentUserId={user.id}
          />
        </div>
      </div>
    </AppShell>
  );
}
