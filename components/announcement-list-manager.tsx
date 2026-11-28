"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  Trash2,
  Paperclip,
  FileText,
  Pin,
  Eye,
  Archive,
  Send,
  RotateCcw,
  Search,
  Plus,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

export type AnnouncementItem = {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  category: string;
  importance: "NORMAL" | "IMPORTANT" | "URGENT";
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  pinned: boolean;
  publishedAt: string | Date | null;
  createdAt: string | Date;
  author: { displayName: string };
  attachments: {
    id: string;
    originalName: string;
    mimeType: string;
    size: number;
  }[];
  _count?: { reads: number };
};

function formatFileSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatDate(date: string | Date | null) {
  if (!date) return "—";
  const d = new Date(date);
  return d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AnnouncementListManager({
  initialAnnouncements,
  isAdmin,
  currentUserId,
}: {
  initialAnnouncements: AnnouncementItem[];
  isAdmin: boolean;
  currentUserId?: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState<AnnouncementItem[]>(initialAnnouncements);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"ALL" | "PUBLISHED" | "DRAFT" | "ARCHIVED">("ALL");
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Sync if props update
  useEffect(() => {
    setItems(initialAnnouncements);
  }, [initialAnnouncements]);

  const filtered = items.filter((a) => {
    if (tab !== "ALL" && a.status !== tab) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        (a.summary && a.summary.toLowerCase().includes(q)) ||
        a.author.displayName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const countByStatus = {
    ALL: items.length,
    PUBLISHED: items.filter((x) => x.status === "PUBLISHED").length,
    DRAFT: items.filter((x) => x.status === "DRAFT").length,
    ARCHIVED: items.filter((x) => x.status === "ARCHIVED").length,
  };

  async function handleDelete(announcementId: string, title: string) {
    const ok = window.confirm(
      `Xác nhận xóa vĩnh viễn thông báo:\n"${title}"\n\nToàn bộ tệp đính kèm liên quan sẽ bị xóa sạch khỏi hệ thống. Thao tác không thể hoàn tác.`
    );
    if (!ok) return;

    setActionBusy(announcementId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/announcements/${announcementId}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? "Không thể xóa thông báo.");
      }

      setItems((prev) => prev.filter((x) => x.id !== announcementId));
      setFeedback({ ok: true, text: `Đã xóa thông báo "${title}" thành công.` });
      router.refresh();
    } catch (e) {
      setFeedback({
        ok: false,
        text: e instanceof Error ? e.message : "Đã xảy ra lỗi khi xóa.",
      });
    } finally {
      setActionBusy(null);
    }
  }

  async function handleStatusTransition(
    announcementId: string,
    action: "publish" | "archive" | "unpublish"
  ) {
    setActionBusy(announcementId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/announcements/${announcementId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? "Không thể cập nhật trạng thái.");
      }

      const statusMap = {
        publish: "PUBLISHED",
        archive: "ARCHIVED",
        unpublish: "DRAFT",
      } as const;

      setItems((prev) =>
        prev.map((x) =>
          x.id === announcementId ? { ...x, status: statusMap[action] } : x
        )
      );
      setFeedback({ ok: true, text: "Đã cập nhật trạng thái thông báo thành công." });
      router.refresh();
    } catch (e) {
      setFeedback({
        ok: false,
        text: e instanceof Error ? e.message : "Đã xảy ra lỗi.",
      });
    } finally {
      setActionBusy(null);
    }
  }

  async function handleTogglePin(announcementId: string, currentPin: boolean) {
    setActionBusy(announcementId);
    try {
      const res = await fetch(`/api/announcements/${announcementId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pinned: !currentPin }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? "Không thể ghim thông báo.");
      }
      setItems((prev) =>
        prev.map((x) =>
          x.id === announcementId ? { ...x, pinned: !currentPin } : x
        )
      );
      router.refresh();
    } catch (e) {
      setFeedback({
        ok: false,
        text: e instanceof Error ? e.message : "Lỗi thao tác ghim.",
      });
    } finally {
      setActionBusy(null);
    }
  }

  async function handleAddAttachment(
    announcementId: string,
    file: File
  ) {
    setActionBusy(announcementId);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/announcements/${announcementId}/attachments`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? "Không thể tải tệp lên.");
      }
      const newAtt = data.data;
      setItems((prev) =>
        prev.map((x) =>
          x.id === announcementId
            ? { ...x, attachments: [...x.attachments, newAtt] }
            : x
        )
      );
      setFeedback({ ok: true, text: `Đã tải lên tệp "${file.name}".` });
      router.refresh();
    } catch (e) {
      setFeedback({
        ok: false,
        text: e instanceof Error ? e.message : "Lỗi khi tải tệp.",
      });
    } finally {
      setActionBusy(null);
    }
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      {/* HEADER SECTION */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: "var(--blue-50)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--blue)",
            }}
          >
            <FileText size={18} />
          </div>
          <div>
            <h2 style={{ fontSize: "16px", fontWeight: 800, margin: 0 }}>
              Quản lý danh sách thông báo &amp; Tệp đính kèm
            </h2>
            <p className="meta" style={{ margin: "2px 0 0", fontSize: "12px" }}>
              Xem chi tiết, tải xuống các tệp đính kèm và thực hiện xóa/đổi trạng thái thông báo.
            </p>
          </div>
        </div>

        {/* SEARCH BOX */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            background: "#fff",
            border: "1px solid var(--line)",
            borderRadius: 8,
            padding: "0 10px",
            height: 36,
            minWidth: 240,
          }}
        >
          <Search size={14} style={{ color: "var(--muted)", marginRight: 8 }} />
          <input
            type="text"
            placeholder="Tìm theo tiêu đề, danh mục..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              border: 0,
              outline: "none",
              fontSize: "12.5px",
              background: "transparent",
              width: "100%",
            }}
          />
        </div>
      </div>

      {/* FILTER TABS */}
      <div
        style={{
          display: "flex",
          gap: 8,
          borderBottom: "1px solid var(--line)",
          paddingBottom: 8,
        }}
      >
        <button
          type="button"
          onClick={() => setTab("ALL")}
          className={`btn btn-sm ${tab === "ALL" ? "btn-primary" : ""}`}
          style={tab !== "ALL" ? { background: "#fff" } : undefined}
        >
          Tất cả ({countByStatus.ALL})
        </button>
        <button
          type="button"
          onClick={() => setTab("PUBLISHED")}
          className={`btn btn-sm ${tab === "PUBLISHED" ? "btn-primary" : ""}`}
          style={tab !== "PUBLISHED" ? { background: "#fff" } : undefined}
        >
          Đã đăng ({countByStatus.PUBLISHED})
        </button>
        <button
          type="button"
          onClick={() => setTab("DRAFT")}
          className={`btn btn-sm ${tab === "DRAFT" ? "btn-primary" : ""}`}
          style={tab !== "DRAFT" ? { background: "#fff" } : undefined}
        >
          Bản nháp ({countByStatus.DRAFT})
        </button>
        <button
          type="button"
          onClick={() => setTab("ARCHIVED")}
          className={`btn btn-sm ${tab === "ARCHIVED" ? "btn-primary" : ""}`}
          style={tab !== "ARCHIVED" ? { background: "#fff" } : undefined}
        >
          Lưu trữ ({countByStatus.ARCHIVED})
        </button>
      </div>

      {/* FEEDBACK BANNER */}
      {feedback && (
        <div
          role="status"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 14px",
            borderRadius: 8,
            fontSize: "12.5px",
            background: feedback.ok ? "var(--green-50)" : "#fef2f2",
            color: feedback.ok ? "var(--green)" : "var(--red)",
            border: `1px solid ${feedback.ok ? "#bbf7d0" : "#fecaca"}`,
          }}
        >
          {feedback.ok ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* LIST OR EMPTY */}
      {filtered.length === 0 ? (
        <div
          className="card"
          style={{
            padding: "36px 20px",
            textAlign: "center",
            color: "var(--muted)",
          }}
        >
          <FileText size={32} style={{ margin: "0 auto 10px", opacity: 0.5 }} />
          <h3 style={{ margin: "0 0 6px", fontSize: "14px", fontWeight: 700 }}>
            Không có thông báo nào phù hợp
          </h3>
          <p style={{ margin: 0, fontSize: "12px" }}>
            Hãy thử đổi bộ lọc hoặc soạn thông báo mới ở biểu mẫu phía trên.
          </p>
        </div>
      ) : (
        <div className="stack" style={{ gap: 14 }}>
          {filtered.map((item) => {
            const isBusy = actionBusy === item.id;
            const canDelete =
              isAdmin ||
              (item.status === "DRAFT" &&
                currentUserId &&
                item.author.displayName);

            return (
              <div
                key={item.id}
                className="card"
                style={{
                  padding: "18px 22px",
                  display: "grid",
                  gap: 12,
                  borderLeft: item.pinned
                    ? "3px solid #1f2a44"
                    : item.status === "PUBLISHED"
                    ? "3px solid var(--blue)"
                    : "3px solid #cbd5e1",
                  opacity: isBusy ? 0.6 : 1,
                  transition: "opacity .2s",
                }}
              >
                {/* TOP META LINE */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      flexWrap: "wrap",
                    }}
                  >
                    {item.status === "PUBLISHED" && (
                      <span className="badge green">Đã đăng</span>
                    )}
                    {item.status === "DRAFT" && (
                      <span className="badge gray">Bản nháp</span>
                    )}
                    {item.status === "ARCHIVED" && (
                      <span className="badge outline">Lưu trữ</span>
                    )}

                    <span className="badge">{item.category}</span>

                    {item.importance === "URGENT" && (
                      <span className="badge red">Khẩn cấp</span>
                    )}
                    {item.importance === "IMPORTANT" && (
                      <span className="badge red">Quan trọng</span>
                    )}

                    {item.pinned && (
                      <span className="badge dark" style={{ display: "inline-flex", gap: 3 }}>
                        <Pin size={10} /> Đã ghim
                      </span>
                    )}
                  </div>

                  <div className="meta" style={{ fontSize: "11.5px" }}>
                    Người đăng: <b>{item.author.displayName}</b> · Ngày:{" "}
                    {formatDate(item.publishedAt ?? item.createdAt)}
                    {item._count && (
                      <> · <Eye size={12} style={{ verticalAlign: "middle" }} /> {item._count.reads} lượt xem</>
                    )}
                  </div>
                </div>

                {/* TITLE & SUMMARY */}
                <div>
                  <h3 style={{ margin: "0 0 6px", fontSize: "15px", fontWeight: 700 }}>
                    <Link
                      href={`/thong-bao/${item.id}`}
                      className="link"
                      style={{ color: "var(--ink)", textDecoration: "none" }}
                    >
                      {item.title}
                    </Link>
                  </h3>
                  {item.summary ? (
                    <p
                      style={{
                        margin: 0,
                        fontSize: "12.5px",
                        color: "var(--muted)",
                        lineHeight: 1.5,
                      }}
                    >
                      {item.summary}
                    </p>
                  ) : item.content ? (
                    <p
                      style={{
                        margin: 0,
                        fontSize: "12.5px",
                        color: "var(--muted)",
                        lineHeight: 1.5,
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}
                    >
                      {item.content}
                    </p>
                  ) : null}
                </div>

                {/* ATTACHMENTS (TỆP ĐÍNH KÈM & TẢI FILE) */}
                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid var(--line)",
                    borderRadius: 8,
                    padding: "10px 14px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: item.attachments.length > 0 ? 8 : 0,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: "12px",
                        fontWeight: 700,
                      }}
                    >
                      <Paperclip size={14} style={{ color: "var(--blue)" }} />
                      <span>
                        Tệp đính kèm ({item.attachments.length}):
                      </span>
                    </div>

                    {/* Quick upload file to this announcement */}
                    {(isAdmin || item.status === "DRAFT") && (
                      <label
                        className="btn btn-sm"
                        style={{
                          background: "#fff",
                          border: "1px solid var(--line)",
                          fontSize: "11px",
                          padding: "4px 8px",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Plus size={12} /> Thêm file vào đây
                        <input
                          type="file"
                          hidden
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              handleAddAttachment(item.id, f);
                              e.target.value = "";
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>

                  {item.attachments.length === 0 ? (
                    <span
                      className="meta"
                      style={{ fontSize: "11.5px", fontStyle: "italic" }}
                    >
                      Thông báo này hiện chưa có file đính kèm.
                    </span>
                  ) : (
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fill, minmax(280px, 1fr))",
                        gap: 8,
                      }}
                    >
                      {item.attachments.map((file) => (
                        <div
                          key={file.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            background: "#fff",
                            border: "1px solid var(--line)",
                            borderRadius: 6,
                            padding: "6px 10px",
                            fontSize: "12px",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              overflow: "hidden",
                              marginRight: 8,
                            }}
                          >
                            <FileText
                              size={15}
                              style={{ color: "var(--blue)", flexShrink: 0 }}
                            />
                            <span
                              style={{
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                fontWeight: 600,
                              }}
                              title={file.originalName}
                            >
                              {file.originalName}
                            </span>
                            <span
                              className="meta"
                              style={{ flexShrink: 0, fontSize: "10.5px" }}
                            >
                              ({formatFileSize(file.size)})
                            </span>
                          </div>

                          {/* DOWNLOAD BUTTON */}
                          <a
                            href={`/api/attachments/${file.id}`}
                            download={file.originalName}
                            className="btn btn-sm btn-primary"
                            style={{
                              padding: "4px 8px",
                              fontSize: "11px",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              flexShrink: 0,
                              textDecoration: "none",
                            }}
                            title={`Tải xuống ${file.originalName}`}
                          >
                            <Download size={12} /> Tải về
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* BOTTOM ACTION BAR */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 8,
                    paddingTop: 6,
                    borderTop: "1px solid #f1f5f9",
                  }}
                >
                  <Link
                    href={`/thong-bao/${item.id}`}
                    className="btn btn-sm"
                    style={{ background: "#fff", display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    <Eye size={13} /> Xem thông báo
                  </Link>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      flexWrap: "wrap",
                    }}
                  >
                    {/* PUBLISH / ARCHIVE ACTIONS (ADMIN OR AUTHOR BCS) */}
                    {item.status !== "PUBLISHED" && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{
                          background: "var(--blue-50)",
                          color: "var(--blue)",
                          border: "1px solid var(--blue-100)",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                        disabled={isBusy}
                        onClick={() => handleStatusTransition(item.id, "publish")}
                      >
                        <Send size={12} /> Đăng công khai
                      </button>
                    )}

                    {item.status === "PUBLISHED" && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{
                            background: "#fff",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                          disabled={isBusy}
                          onClick={() => handleStatusTransition(item.id, "unpublish")}
                        >
                          <RotateCcw size={12} /> Gỡ về nháp
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{
                            background: "#fff",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                          disabled={isBusy}
                          onClick={() => handleStatusTransition(item.id, "archive")}
                        >
                          <Archive size={12} /> Lưu trữ
                        </button>
                      </>
                    )}

                    {/* PIN / UNPIN (ONLY ADMIN) */}
                    {isAdmin && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{
                          background: item.pinned ? "#1f2a44" : "#fff",
                          color: item.pinned ? "#fff" : "var(--ink)",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                        disabled={isBusy}
                        onClick={() => handleTogglePin(item.id, item.pinned)}
                      >
                        <Pin size={12} /> {item.pinned ? "Bỏ ghim" : "Ghim"}
                      </button>
                    )}

                    {/* DELETE BUTTON (ADMIN OR AUTHOR DRAFT) */}
                    {canDelete && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{
                          color: "var(--red)",
                          background: "var(--red-50)",
                          border: "1px solid #fecaca",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                        disabled={isBusy}
                        onClick={() => handleDelete(item.id, item.title)}
                        title="Xóa vĩnh viễn thông báo này"
                      >
                        <Trash2 size={13} /> Xóa
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
