"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bot, ExternalLink, RotateCcw, Send, Sparkles, X } from "lucide-react";

type UiMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  navigateTo?: string;
  actionLabel?: string;
};

const QUICK_PROMPTS = [
  "Xem lịch học và phòng học của tôi",
  "Lịch thi và phòng thi học kỳ này",
  "Mở trang thông tin của tôi xem lịch học",
  "Điểm GPA và chuyên cần của tôi",
  "Lịch tiếp sinh viên của Cố vấn học tập",
];

/** Chuyển đổi văn bản có **in đậm** và đường dẫn nội bộ (/thanh-vien/..., /thong-bao/...) sang phần tử React an toàn. */
function renderFormattedText(text: string, onNavigate?: () => void) {
  const lines = text.split("\n");
  return lines.map((line, lineIdx) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|\/(?:thanh-vien|thong-bao|co-van|ban-can-su)(?:\/[a-zA-Z0-9_-]+)?(?:#[a-zA-Z0-9_-]+)?)/g);
    return (
      <span key={lineIdx}>
        {tokens.map((tok, i) => {
          if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
            return <strong key={i}>{tok.slice(2, -2)}</strong>;
          }
          if (/^\/(thanh-vien|thong-bao|co-van|ban-can-su)/.test(tok)) {
            return (
              <Link
                key={i}
                href={tok}
                onClick={onNavigate}
                style={{ color: "var(--blue)", fontWeight: 700, textDecoration: "underline" }}
              >
                {tok}
              </Link>
            );
          }
          return <span key={i}>{tok}</span>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </span>
    );
  });
}

export function AiChatbox({ userName }: { userName: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  const welcomeMessage: UiMessage = {
    id: "welcome",
    role: "assistant",
    content: `Xin chào **${userName}**! 👋 Mình là **Trợ lý Học vụ AI lớp DA26TTNT**.\n\nMình có thể tư vấn **lịch học, phòng học, lịch thi** từ tệp dữ liệu Quản trị viên đã cung cấp và mở trực tiếp mục **Lịch học & Phòng học** trên trang hồ sơ cá nhân giúp bạn!`,
  };

  const [messages, setMessages] = useState<UiMessage[]>([welcomeMessage]);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages, busy, open]);

  async function sendQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || busy) return;

    const userMsg: UiMessage = { id: `u-${Date.now()}`, role: "user", content: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setBusy(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: messages
            .filter((m) => m.id !== "welcome")
            .slice(-8)
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            content: json.error ?? "Xin lỗi, hiện mình chưa xử lý được câu hỏi này. Bạn thử lại nhé!",
          },
        ]);
        return;
      }

      const data = json.data as {
        reply: string;
        navigateTo?: string;
        actionLabel?: string;
        autoNavigate?: boolean;
      };

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          navigateTo: data.navigateTo,
          actionLabel: data.actionLabel,
        },
      ]);

      if (data.autoNavigate && data.navigateTo) {
        router.push(data.navigateTo);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "Không kết nối được máy chủ. Vui lòng kiểm tra kết nối mạng.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {/* NÚT NỔI GÓC DƯỚI PHẢI */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Mở Trợ lý AI Học vụ"
          style={{
            position: "fixed",
            right: 22,
            bottom: 22,
            zIndex: 950,
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: "12px 18px",
            borderRadius: 999,
            border: "1px solid rgba(255,255,255,0.28)",
            background: "linear-gradient(135deg, #0b57d0 0%, #4338ca 100%)",
            color: "#fff",
            fontWeight: 750,
            fontSize: "13.5px",
            boxShadow: "0 12px 32px rgba(11, 87, 208, 0.38)",
          }}
        >
          <Sparkles size={17} />
          <span>Trợ lý AI Học vụ</span>
        </button>
      )}

      {/* CỬA SỔ CHAT AI */}
      {open && (
        <div
          role="dialog"
          aria-label="Trợ lý AI Học vụ DA26TTNT"
          style={{
            position: "fixed",
            right: 20,
            bottom: 20,
            zIndex: 960,
            width: "min(415px, calc(100vw - 28px))",
            height: "min(600px, calc(100vh - 88px))",
            display: "flex",
            flexDirection: "column",
            background: "#fff",
            borderRadius: 18,
            border: "1px solid var(--line)",
            boxShadow: "0 24px 60px rgba(15, 23, 42, 0.28)",
            overflow: "hidden",
          }}
        >
          {/* HEADER */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              padding: "14px 16px",
              background: "linear-gradient(135deg, #0b57d0 0%, #3730a3 100%)",
              color: "#fff",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 11,
                  background: "rgba(255,255,255,0.18)",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <Bot size={20} />
              </span>
              <div>
                <strong style={{ display: "block", fontSize: "14px", lineHeight: 1.2 }}>
                  Trợ lý AI — Lớp DA26TTNT
                </strong>
                <small style={{ fontSize: "11px", opacity: 0.9 }}>
                  ● Đồng bộ Lịch học, Lịch thi & Hồ sơ SV
                </small>
              </div>
            </div>

            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                title="Làm mới cuộc trò chuyện"
                onClick={() => setMessages([welcomeMessage])}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  border: 0,
                  background: "rgba(255,255,255,0.16)",
                  color: "#fff",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <RotateCcw size={14} />
              </button>
              <button
                type="button"
                title="Đóng cửa sổ chat"
                onClick={() => setOpen(false)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  border: 0,
                  background: "rgba(255,255,255,0.16)",
                  color: "#fff",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* MESSAGE LIST */}
          <div
            ref={bodyRef}
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "14px",
              background: "#f6f8fc",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                  maxWidth: "88%",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <div
                  style={{
                    padding: "10px 13px",
                    borderRadius: m.role === "user" ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                    background: m.role === "user" ? "var(--blue)" : "#fff",
                    color: m.role === "user" ? "#fff" : "var(--ink)",
                    border: m.role === "user" ? "none" : "1px solid var(--line)",
                    fontSize: "12.8px",
                    lineHeight: 1.55,
                    boxShadow: "0 2px 6px rgba(15, 23, 42, 0.04)",
                  }}
                >
                  {m.role === "user" ? m.content : renderFormattedText(m.content)}
                </div>

                {m.navigateTo && m.actionLabel && (
                  <Link
                    href={m.navigateTo}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      alignSelf: "flex-start",
                      padding: "6px 11px",
                      borderRadius: 8,
                      background: "var(--blue-50)",
                      border: "1px solid var(--blue-100)",
                      color: "var(--blue)",
                      fontSize: "11.5px",
                      fontWeight: 700,
                    }}
                  >
                    <ExternalLink size={12} />
                    <span>{m.actionLabel}</span>
                  </Link>
                )}
              </div>
            ))}

            {busy && (
              <div
                style={{
                  alignSelf: "flex-start",
                  padding: "9px 13px",
                  borderRadius: "14px 14px 14px 4px",
                  background: "#fff",
                  border: "1px solid var(--line)",
                  fontSize: "12px",
                  color: "var(--muted)",
                }}
              >
                Đang tra cứu dữ liệu lịch học & hồ sơ...
              </div>
            )}
          </div>

          {/* QUICK SUGGESTIONS */}
          <div
            style={{
              display: "flex",
              gap: 6,
              overflowX: "auto",
              padding: "8px 12px",
              background: "#fff",
              borderTop: "1px solid var(--line)",
            }}
          >
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={busy}
                onClick={() => sendQuestion(q)}
                style={{
                  whiteSpace: "nowrap",
                  padding: "5px 10px",
                  borderRadius: 999,
                  border: "1px solid var(--blue-100)",
                  background: "var(--blue-50)",
                  color: "var(--blue)",
                  fontSize: "11px",
                  fontWeight: 650,
                  flex: "none",
                }}
              >
                {q}
              </button>
            ))}
          </div>

          {/* INPUT FORM */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            style={{
              display: "flex",
              gap: 8,
              padding: "10px 12px",
              background: "#fff",
              borderTop: "1px solid var(--line)",
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi lịch học, phòng học, lịch thi, MSSV..."
              disabled={busy}
              className="field"
              style={{ height: 38, borderRadius: 10, fontSize: "12.5px" }}
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="btn btn-primary"
              style={{ padding: "0 14px", height: 38, borderRadius: 10 }}
              aria-label="Gửi câu hỏi"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
