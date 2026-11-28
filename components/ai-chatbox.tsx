"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bot, ExternalLink, Lock, RotateCcw, Send, ShieldCheck, Sparkles, X } from "lucide-react";

type UiMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  navigateTo?: string;
  actionLabel?: string;
  requestTvuAuth?: boolean;
  defaultTvuUser?: string;
};

const QUICK_PROMPTS = [
  "Xem lịch học và phòng học của tôi",
  "Đồng bộ TKB từ ttsv.tvu.edu.vn/#/tkb-tuan",
  "Lịch thi và phòng thi học kỳ này",
  "Điểm GPA và chuyên cần của tôi",
  "Lịch tiếp sinh viên của Cố vấn học tập",
];

function renderFormattedText(text: string, onNavigate?: () => void) {
  const lines = text.split("\n");
  return lines.map((line, lineIdx) => {
    const tokens = line.split(
      /(\*\*[^*]+\*\*|https:\/\/ttsv\.tvu\.edu\.vn(?:\/#\/tkb-tuan)?|\/(?:thanh-vien|thong-bao|co-van|ban-can-su)(?:\/[a-zA-Z0-9_-]+)?(?:#[a-zA-Z0-9_-]+)?)/g,
    );
    return (
      <span key={lineIdx}>
        {tokens.map((tok, i) => {
          if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
            return <strong key={i}>{tok.slice(2, -2)}</strong>;
          }
          if (tok.startsWith("https://ttsv.tvu.edu.vn")) {
            return (
              <a
                key={i}
                href={tok}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "var(--blue)", fontWeight: 700, textDecoration: "underline" }}
              >
                {tok}
              </a>
            );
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

/** Thử kết nối trực tiếp từ trình duyệt của sinh viên (mạng Việt Nam) tới ttsv.tvu.edu.vn nếu CORS cho phép. */
async function tryBrowserDirectTvuFetch(username: string, password: string) {
  const bases = ["https://ttsv.tvu.edu.vn/api", "https://ttsv.tvu.edu.vn/public/api"];
  for (const base of bases) {
    const loginRes = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ username, password, grant_type: "password" }).toString(),
    });
    if (loginRes.status === 404) continue;
    const loginJson = await loginRes.json();
    if (!loginRes.ok || !loginJson.access_token) {
      throw new Error(loginJson.message || loginJson.error_description || "INVALID_CREDENTIALS");
    }

    const authHeaders = {
      Authorization: `Bearer ${loginJson.access_token}`,
      "Content-Type": "application/json",
    };

    const hkRes = await fetch(`${base}/sch/w-locdshockytkbuser`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        filter: { is_tieng_anh: null },
        additional: { paging: { limit: 100, page: 1 }, ordering: [{ name: "hoc_ky", order_type: 1 }] },
      }),
    });
    const hkJson = await hkRes.json();
    const currentHocKy = hkJson?.data?.hoc_ky_theo_ngay_hien_tai ?? hkJson?.data?.ds_hoc_ky?.[0]?.hoc_ky;
    const semesterLabel =
      hkJson?.data?.ds_hoc_ky?.find((h: { hoc_ky: number }) => h.hoc_ky === currentHocKy)?.ten_hoc_ky ??
      `Học kỳ ${currentHocKy}`;

    const [tkbRes, examRes] = await Promise.all([
      fetch(`${base}/sch/w-locdstkbtuanusertheohocky`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          filter: { hoc_ky: currentHocKy, ten_hoc_ky: "" },
          additional: { paging: { limit: 100, page: 1 }, ordering: [{ name: null, order_type: null }] },
        }),
      }),
      fetch(`${base}/epm/w-locdslichthisvtheohocky`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          filter: { hoc_ky: currentHocKy },
          additional: { paging: { limit: 100, page: 1 }, ordering: [{ name: null, order_type: null }] },
        }),
      }).catch(() => null),
    ]);

    const tkbJson = await tkbRes.json();
    const examJson = await examRes?.json().catch(() => ({}));

    return {
      studentDisplayName: loginJson.name || username,
      semesterLabel,
      tkbData: tkbJson?.data,
      examData: examJson?.data,
    };
  }
  throw new Error("CORS_OR_NETWORK");
}

function TvuConsentCard({
  defaultUsername,
  onSynced,
  onDecline,
}: {
  defaultUsername: string;
  onSynced: (msg: UiMessage) => void;
  onDecline: () => void;
}) {
  const router = useRouter();
  const [username, setUsername] = useState(defaultUsername);
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (done) return null;

  async function handleSync(e: React.FormEvent) {
    e.preventDefault();
    if (!consent) {
      setErr("Bạn cần tích đồng ý để AI truy cập trang ttsv.tvu.edu.vn/#/tkb-tuan.");
      return;
    }
    setSyncing(true);
    setErr(null);

    try {
      let res: Response;
      // Thử kết nối trực tiếp từ trình duyệt mạng Việt Nam trước; nếu bị chặn CORS thì chuyển qua máy chủ /api/tvu-sync
      try {
        const clientPayload = await tryBrowserDirectTvuFetch(username.trim(), password);
        res = await fetch("/api/tvu-sync", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ consent: true, username: username.trim(), clientPayload }),
        });
      } catch (browserErr) {
        if (browserErr instanceof Error && browserErr.message !== "CORS_OR_NETWORK" && !browserErr.message.includes("Failed to fetch")) {
          setErr(browserErr.message);
          setSyncing(false);
          return;
        }
        res = await fetch("/api/tvu-sync", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ consent: true, username: username.trim(), password }),
        });
      }

      const json = await res.json().catch(() => ({}));
      setPassword(""); // Xóa mật khẩu khỏi bộ nhớ ngay lập tức

      if (!res.ok) {
        setErr(json.error ?? "Không thể lấy thời khóa biểu từ ttsv.tvu.edu.vn.");
        return;
      }

      const d = json.data as {
        studentCode: string;
        studentName: string;
        memberId: string | null;
        semester: string;
        weekInfo: string;
        count: number;
        items: {
          dayOfWeek: string;
          timeSlot: string;
          subjectName: string;
          room: string;
          lecturer: string | null;
          examDate: string | null;
          examTime: string | null;
          examRoom: string | null;
        }[];
      };

      const lines: string[] = [
        `✅ **Đã lấy thành công Thời khóa biểu từ https://ttsv.tvu.edu.vn/#/tkb-tuan!**`,
        `• **Sinh viên:** **${d.studentName}** (MSSV: **${d.studentCode}**)`,
        `• **Đợt học:** ${d.weekInfo}`,
      ];

      if (d.items.length === 0) {
        lines.push(`\nHiện tuần này không có tiết học nào trên trang /#/tkb-tuan.`);
      } else {
        lines.push(`\n📅 **Chi tiết Lịch học & Phòng học thực tế (${d.items.length} môn):**`);
        for (const s of d.items) {
          lines.push(
            `• **${s.dayOfWeek}** (${s.timeSlot}): **${s.subjectName}**\n  📍 **Phòng học:** **${s.room}**${s.lecturer ? ` · GV: ${s.lecturer}` : ""}${s.examDate ? `\n  📝 **Lịch thi:** ${s.examDate} (${s.examTime ?? ""}) — Phòng: **${s.examRoom ?? s.room}**` : ""}`,
          );
        }
      }

      setDone(true);
      router.refresh();
      onSynced({
        id: `tvu-ok-${Date.now()}`,
        role: "assistant",
        content: lines.join("\n"),
        navigateTo: d.memberId ? `/thanh-vien/${d.memberId}#lich-hoc` : undefined,
        actionLabel: d.memberId ? `Xem bảng Lịch học & Phòng học trên hồ sơ ${d.studentName}` : undefined,
      });
    } catch {
      setErr("Không kết nối được máy chủ.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <form
      onSubmit={handleSync}
      style={{
        padding: "12px 14px",
        borderRadius: 12,
        background: "#fff",
        border: "1.5px solid var(--blue-100)",
        boxShadow: "0 6px 18px rgba(11, 87, 208, 0.08)",
        display: "grid",
        gap: 9,
        fontSize: "12px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--blue)", fontWeight: 750 }}>
        <ShieldCheck size={15} />
        <span>Xác nhận truy cập ttsv.tvu.edu.vn/#/tkb-tuan</span>
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        <label style={{ fontWeight: 650 }}>Tài khoản TVU (Mã số sinh viên)</label>
        <input
          className="field"
          style={{ height: 34, fontSize: "12.5px" }}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="VD: 119526039"
          required
        />
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        <label style={{ fontWeight: 650 }}>Mật khẩu ttsv.tvu.edu.vn</label>
        <input
          type="password"
          className="field"
          style={{ height: 34, fontSize: "12.5px" }}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Nhập mật khẩu cổng thông tin SV..."
          autoComplete="off"
          required
        />
      </div>

      <label style={{ display: "flex", alignItems: "flex-start", gap: 7, fontSize: "11.5px", color: "var(--ink-2)", lineHeight: 1.45 }}>
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          style={{ marginTop: 2 }}
        />
        <span>
          Tôi đồng ý cho AI đăng nhập 1 lần vào <b>ttsv.tvu.edu.vn/#/tkb-tuan</b> để xem lịch học & phòng học giúp tôi (cam kết <b>không lưu mật khẩu</b>).
        </span>
      </label>

      {err && (
        <div className="error" style={{ padding: "8px 10px", fontSize: "11.5px" }} role="alert">
          {err}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button
          type="button"
          className="btn btn-sm"
          disabled={syncing}
          onClick={() => {
            setDone(true);
            onDecline();
          }}
        >
          Không đồng ý
        </button>
        <button type="submit" className="btn btn-sm btn-primary" disabled={syncing}>
          <Lock size={12} />
          <span>{syncing ? "Đang đọc /#/tkb-tuan..." : "Đồng ý & Xem TKB"}</span>
        </button>
      </div>
    </form>
  );
}

export function AiChatbox({ userName }: { userName: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  const welcomeMessage: UiMessage = {
    id: "welcome",
    role: "assistant",
    content: `Xin chào **${userName}**! 👋 Mình là **Trợ lý Học vụ AI lớp DA26TTNT**.\n\nMình có thể:\n• Hỏi ý kiến bạn để đăng nhập 1 lần vào **https://ttsv.tvu.edu.vn/#/tkb-tuan** xem **lịch học tuần, phòng học & lịch thi thực tế** giúp bạn (không lưu mật khẩu).\n• Tư vấn lịch học từ file Excel của Quản trị viên, điểm GPA, Cố vấn học tập & thông báo lớp.`,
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
    setMessages((prev) => [...prev, userMsg]);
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
            content: json.error ?? "Xin lỗi, hiện mình chưa xử lý được câu hỏi này.",
          },
        ]);
        return;
      }

      const data = json.data as {
        reply: string;
        navigateTo?: string;
        actionLabel?: string;
        autoNavigate?: boolean;
        requestTvuAuth?: boolean;
        defaultTvuUser?: string;
      };

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          navigateTo: data.navigateTo,
          actionLabel: data.actionLabel,
          requestTvuAuth: data.requestTvuAuth,
          defaultTvuUser: data.defaultTvuUser,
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

      {open && (
        <div
          role="dialog"
          aria-label="Trợ lý AI Học vụ DA26TTNT"
          style={{
            position: "fixed",
            right: 20,
            bottom: 20,
            zIndex: 960,
            width: "min(425px, calc(100vw - 28px))",
            height: "min(620px, calc(100vh - 88px))",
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
                  ● Kết nối CSDL lớp & ttsv.tvu.edu.vn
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
                  maxWidth: "92%",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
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

                {m.requestTvuAuth && (
                  <TvuConsentCard
                    defaultUsername={m.defaultTvuUser ?? ""}
                    onSynced={(okMsg) => setMessages((prev) => [...prev, okMsg])}
                    onDecline={() =>
                      setMessages((prev) => [
                        ...prev,
                        {
                          id: `decline-${Date.now()}`,
                          role: "assistant",
                          content:
                            "Đã hủy truy cập ttsv.tvu.edu.vn. Bạn vẫn có thể tự xem tại https://ttsv.tvu.edu.vn/#/tkb-tuan hoặc hỏi mình về thông báo lớp, điểm số và Cố vấn học tập nhé!",
                        },
                      ])
                    }
                  />
                )}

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
                Đang xử lý yêu cầu...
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
              placeholder="Hỏi lịch học, phòng học, đồng bộ ttsv.tvu.edu.vn..."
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
