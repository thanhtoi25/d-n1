"use client";

import { useState } from "react";
import { Check, CheckCircle2, RotateCcw, Share2 } from "lucide-react";
import { useRouter } from "next/navigation";

export function NoticeInteractionBar({
  announcementId,
  initialRead,
  canUnpublish = false,
}: {
  announcementId: string;
  initialRead: boolean;
  canUnpublish?: boolean;
}) {
  const router = useRouter();
  const [read, setRead] = useState(initialRead);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function handleMarkRead() {
    if (read || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/announcements/${announcementId}/read`, {
        method: "POST",
      });
      if (res.ok) {
        setRead(true);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleUnpublish() {
    if (!window.confirm("Bạn có chắc chắn muốn gỡ thông báo này về bản nháp? Thông báo sẽ không còn hiển thị công khai.")) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/announcements/${announcementId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "unpublish" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Không thể gỡ về nháp.");
      setMsg("Đã gỡ thông báo về bản nháp thành công.");
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Đã có lỗi xảy ra.");
    } finally {
      setBusy(false);
    }
  }

  function handleShare() {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }

  return (
    <div className="stack" style={{ gap: 8, marginTop: 18 }}>
      <div style={{ display: "grid", gridTemplateColumns: canUnpublish ? "1fr auto auto" : "1fr auto", gap: 10 }}>
        {read ? (
          <button
            className="btn btn-soft"
            type="button"
            disabled
            style={{ justifyContent: "center", color: "var(--green)", borderColor: "#bbf7d0", background: "var(--green-50)" }}
          >
            <CheckCircle2 size={15} />
            Bạn đã xác nhận đọc thông báo
          </button>
        ) : (
          <button
            className="btn btn-primary"
            type="button"
            disabled={busy}
            onClick={handleMarkRead}
            style={{ justifyContent: "center" }}
          >
            <Check size={15} />
            {busy ? "Đang xác nhận..." : "Xác nhận đã đọc thông báo"}
          </button>
        )}

        {canUnpublish && (
          <button
            className="btn"
            type="button"
            disabled={busy}
            onClick={handleUnpublish}
            style={{ background: "#fff", display: "inline-flex", alignItems: "center", gap: 6 }}
            title="Gỡ thông báo về bản nháp"
          >
            <RotateCcw size={14} />
            Gỡ về nháp
          </button>
        )}

        <button
          className="btn"
          type="button"
          onClick={handleShare}
          style={{ background: "#fff", display: "inline-flex", alignItems: "center", gap: 6 }}
        >
          <Share2 size={15} />
          {copied ? "Đã chép link!" : "Chia sẻ"}
        </button>
      </div>
      {msg && (
        <div style={{ fontSize: "12px", color: msg.includes("thành công") ? "var(--green)" : "var(--red)" }}>
          {msg}
        </div>
      )}
    </div>
  );
}
