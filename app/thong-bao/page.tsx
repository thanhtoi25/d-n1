import Link from "next/link";
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Megaphone,
  Paperclip,
  Pin,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { RichText } from "@/components/rich-text";
import { NoticeInteractionBar } from "@/components/notice-interaction-bar";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  announcementListQuery,
  getAnnouncement,
  listAnnouncements,
} from "@/lib/services/announcements";
import { formatDate, initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

function formatFileSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default async function AnnouncementsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser("/thong-bao");
  const sp = await searchParams;
  const q = sp.q || "";
  const cat = sp.cat || "all"; // all | study | schedule | activity | other
  const tag = sp.tag || ""; // "" | pinned | important | new
  const sort = sp.sort || "newest"; // newest | oldest
  const selectedId = sp.id;

  const query = announcementListQuery.parse({
    q: q || undefined,
    status: "PUBLISHED",
    page: 1,
    pageSize: 50,
  });

  const [rawData, pinnedCount, memberCount] = await Promise.all([
    listAnnouncements(query, user),
    prisma.announcement.count({ where: { status: "PUBLISHED", pinned: true } }),
    prisma.member.count(),
  ]);

  let filteredItems = rawData.items;
  if (cat !== "all") {
    filteredItems = filteredItems.filter((a) => {
      const c = a.category.toLowerCase();
      if (cat === "study") return c.includes("học tập") || c.includes("lịch thi");
      if (cat === "schedule") return c.includes("lịch sinh hoạt") || c.includes("sinh hoạt");
      if (cat === "activity") return c.includes("hoạt động") || c.includes("phong trào");
      if (cat === "other") return c.includes("học bổng") || c.includes("học vụ") || c.includes("khác");
      return true;
    });
  }
  if (tag === "pinned") filteredItems = filteredItems.filter((a) => a.pinned);
  else if (tag === "important") filteredItems = filteredItems.filter((a) => a.importance !== "NORMAL");
  else if (tag === "new") filteredItems = filteredItems.filter((a) => a.isNew);

  if (sort === "oldest") {
    filteredItems = [...filteredItems].reverse();
  }

  const data = { ...rawData, items: filteredItems };

  // Selected announcement for the right detail panel
  const selectedSummary =
    (selectedId ? data.items.find((a) => a.id === selectedId) : null) || data.items[0] || null;

  const selectedNotice = selectedSummary
    ? await getAnnouncement(selectedSummary.id, user).catch(() => null)
    : null;

  return (
    <AppShell active="/thong-bao">
      <div className="content">
        {/* BANNER HEADER CARD */}
        <div className="notice-head">
          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
              <span className="badge" style={{ background: "var(--blue-50)", color: "var(--blue)", fontWeight: 750 }}>
                BẢNG TIN CHÍNH THỨC
              </span>
              <span className="meta" style={{ fontFamily: "var(--mono)", fontSize: "11px" }}>
                KHOA CÔNG NGHỆ THÔNG TIN • HỌC KỲ I (2026 - 2027)
              </span>
            </div>
            <h1>Trung tâm Thông báo Học vụ & Hoạt động Lớp</h1>
            <p>Kênh điều hành, cập nhật biểu mẫu đồ án, lịch học bù và thông báo quan trọng từ Ban Cán sự DA26TTNT.</p>
          </div>

          <div className="kpis">
            <div className="kpi">
              <Pin size={18} />
              <div>
                <small>ĐANG GHIM</small>
                <strong>{String(pinnedCount || 0).padStart(2, "0")} Thông báo</strong>
              </div>
            </div>

            <div className="kpi" style={{ background: "var(--green-50)" }}>
              <CheckCircle size={18} style={{ color: "var(--green)" }} />
              <div>
                <small style={{ color: "var(--green)" }}>SĨ SỐ HIỆN TẠI</small>
                <strong style={{ color: "var(--green)" }}>{memberCount} SV</strong>
              </div>
            </div>
          </div>
        </div>

        {/* TABS & CATEGORIES BAR */}
        <div className="filter-card" style={{ marginBottom: 16 }}>
          <div className="row">
            <div className="tabs">
              <Link href="/thong-bao?cat=all" className={`tab ${cat === "all" ? "active" : ""}`}>
                <Megaphone size={14} />
                <span>Tất cả thông báo</span>
              </Link>
              <Link href="/thong-bao?cat=study" className={`tab ${cat === "study" ? "active" : ""}`}>
                <BookOpen size={14} />
                <span>Học tập</span>
              </Link>
              <Link href="/thong-bao?cat=schedule" className={`tab ${cat === "schedule" ? "active" : ""}`}>
                <Calendar size={14} />
                <span>Lịch sinh hoạt</span>
              </Link>
              <Link href="/thong-bao?cat=activity" className={`tab ${cat === "activity" ? "active" : ""}`}>
                <SlidersHorizontal size={14} />
                <span>Hoạt động lớp</span>
              </Link>
              <Link href="/thong-bao?cat=other" className={`tab ${cat === "other" ? "active" : ""}`}>
                <span>... Khác</span>
              </Link>
            </div>

            <div style={{ display: "flex", gap: 8, alignItems: "center", marginLeft: "auto" }}>
              <span className="meta" style={{ fontSize: "11px", fontWeight: 700 }}>
                Nhãn lọc:
              </span>
              <Link
                href={`/thong-bao?cat=${cat}${tag === "pinned" ? "" : "&tag=pinned"}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                className={`chip ${tag === "pinned" ? "active" : ""}`}
              >
                <Pin size={12} /> Đã ghim
              </Link>
              <Link
                href={`/thong-bao?cat=${cat}${tag === "important" ? "" : "&tag=important"}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                className={`chip ${tag === "important" ? "active" : ""}`}
                style={{ color: "var(--red)" }}
              >
                ! Quan trọng
              </Link>
              <Link
                href={`/thong-bao?cat=${cat}${tag === "new" ? "" : "&tag=new"}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                className={`chip ${tag === "new" ? "active" : ""}`}
                style={{ color: "var(--blue)" }}
              >
                ● Mới
              </Link>
            </div>
          </div>

          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <form action="/thong-bao" style={{ flex: 1 }}>
              <input type="hidden" name="cat" value={cat} />
              {tag && <input type="hidden" name="tag" value={tag} />}
              <div className="search" style={{ width: "100%", background: "#f8fafc" }}>
                <Search size={14} />
                <input name="q" defaultValue={q} placeholder="Tìm theo tiêu đề, người đăng, mã học phần, nội dung văn bản..." />
              </div>
            </form>
            <Link
              href={`/thong-bao?cat=${cat}${tag ? `&tag=${tag}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}&sort=${sort === "oldest" ? "newest" : "oldest"}`}
              className="term-chip"
              style={{ height: 38, cursor: "pointer" }}
            >
              <span>Thời gian: {sort === "oldest" ? "Cũ nhất" : "Mới nhất"}</span>
            </Link>
          </div>
        </div>

        {/* MASTER-DETAIL SPLIT GRID */}
        <div className="notice-layout">
          {/* LEFT LIST */}
          <div className="stack" style={{ gap: 12 }}>
            {data.items.length === 0 ? (
              <div className="card card-body" style={{ textAlign: "center", padding: "40px" }}>
                Không có thông báo nào phù hợp.
              </div>
            ) : (
              data.items.map((item, idx) => {
                const isSelected = selectedNotice?.id === item.id;
                const isUrgent = item.importance === "URGENT";

                return (
                  <Link
                    key={item.id}
                    href={`/thong-bao?id=${item.id}${cat !== "all" ? `&cat=${cat}` : ""}${tag ? `&tag=${tag}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}${sort !== "newest" ? `&sort=${sort}` : ""}`}
                    className={`notice-card c-${idx % 4} ${isUrgent ? "urgent" : ""} ${isSelected ? "selected" : ""}`}
                  >
                    <div className="top">
                      <div className="badges">
                        {item.pinned && (
                          <span className="badge red" style={{ padding: "2px 7px" }}>
                            <Pin size={10} /> ĐÃ GHIM
                          </span>
                        )}
                        {item.importance !== "NORMAL" && (
                          <span className="badge dark" style={{ padding: "2px 7px" }}>
                            ! QUAN TRỌNG
                          </span>
                        )}
                        <span className="badge outline" style={{ padding: "2px 7px" }}>
                          {item.category}
                        </span>
                      </div>
                      <span className="date">
                        <Clock size={12} /> {formatDate(item.publishedAt)}
                      </span>
                    </div>

                    <h3>{item.title}</h3>
                    {item.summary && <p>{item.summary}</p>}

                    <div className="bottom">
                      <div className="who">
                        <span className="avatar">{initials(item.author)}</span>
                        <span>
                          <b>{item.author}</b> • Tổng hợp học vụ
                        </span>
                      </div>

                      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                        {item.attachments.length > 0 && (
                          <span className="files">
                            <Paperclip size={13} /> {item.attachments.length} tệp
                          </span>
                        )}
                        {item.deadline && (
                          <span className="deadline">
                            <Clock size={13} /> Hạn chót: {formatDate(item.deadline)}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })
            )}
          </div>

          {/* RIGHT PREVIEW / DETAIL VIEW */}
          {selectedNotice && (
            <div className="preview">
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                {selectedNotice.pinned && <span className="badge red">ĐÃ GHIM</span>}
                {selectedNotice.importance !== "NORMAL" && <span className="badge dark">QUAN TRỌNG</span>}
                <span className="badge outline">{selectedNotice.category}</span>
                <span className="meta" style={{ marginLeft: "auto", fontFamily: "var(--mono)", fontSize: "11px" }}>
                  {formatDate(selectedNotice.publishedAt ?? selectedNotice.createdAt)}
                </span>
              </div>

              <h2>{selectedNotice.title}</h2>

              <div className="author-box">
                <div className="who">
                  <span className="avatar">{initials(selectedNotice.author)}</span>
                  <div>
                    <strong>{selectedNotice.author}</strong>
                    <small>Phụ trách Giáo vụ DA26TTNT</small>
                  </div>
                </div>
                <span className="badge green" style={{ display: "inline-flex", gap: 4 }}>
                  <CheckCircle size={12} /> Đã xác thực
                </span>
              </div>

              {selectedNotice.summary && (
                <div className="summary-box">
                  <b>Tóm tắt:</b> {selectedNotice.summary}
                </div>
              )}

              <div className="prose">
                <RichText text={selectedNotice.content} />
              </div>

              {/* TÀI LIỆU ĐÍNH KÈM THỰC TẾ */}
              {selectedNotice.attachments.length > 0 ? (
                <div style={{ marginTop: 18 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <strong style={{ fontSize: "12.5px" }}>
                      Tài liệu đính kèm ({selectedNotice.attachments.length})
                    </strong>
                  </div>

                  <div className="file-list">
                    {selectedNotice.attachments.map((file) => {
                      const ext = file.originalName.split(".").pop()?.toLowerCase() ?? "";
                      const isExcel = ["xlsx", "xls", "csv"].includes(ext);
                      const isPdf = ext === "pdf";

                      return (
                        <div key={file.id} className="file-item">
                          <span
                            className={`icon-box ${isExcel ? "green" : isPdf ? "red" : "blue"}`}
                            style={{ width: 32, height: 32, borderRadius: 6 }}
                          >
                            {isExcel ? <FileSpreadsheet size={16} /> : <FileText size={16} />}
                          </span>
                          <div className="main">
                            <strong style={{ fontSize: "12px", display: "block" }}>{file.originalName}</strong>
                            <span className="meta">{formatFileSize(file.size)}</span>
                          </div>
                          <a
                            href={`/api/attachments/${file.id}`}
                            download={file.originalName}
                            style={{ color: "var(--blue)", display: "flex", alignItems: "center", padding: 6 }}
                            title={`Tải xuống ${file.originalName}`}
                          >
                            <Download size={16} />
                          </a>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: 14, fontSize: "12px", color: "var(--muted)", fontStyle: "italic" }}>
                  Thông báo này không có tệp đính kèm.
                </div>
              )}

              {/* ACTION BUTTONS */}
              <NoticeInteractionBar
                announcementId={selectedNotice.id}
                initialRead={selectedNotice.read}
                canUnpublish={user.role === "ADMIN"}
              />

              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid var(--line)",
                  borderRadius: 10,
                  padding: "12px",
                  display: "flex",
                  gap: 10,
                  alignItems: "center",
                  marginTop: 16,
                }}
              >
                <div className="icon-box" style={{ width: 34, height: 34, borderRadius: 8 }}>
                  <Bell size={16} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong style={{ fontSize: "12px", display: "block" }}>Cần hỗ trợ học vụ gấp?</strong>
                  <span className="meta" style={{ fontSize: "10.5px" }}>
                    Liên hệ Văn phòng Khoa hoặc BCS lớp
                  </span>
                </div>
                <Link href="/co-van" className="btn btn-sm btn-soft">
                  Gửi yêu cầu →
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
