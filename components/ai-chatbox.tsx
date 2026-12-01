"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bot, ExternalLink, Lock, RefreshCw, Send, ShieldCheck, Sparkles, Trash2, UserCheck, X } from "lucide-react";

type UiMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  navigateTo?: string;
  actionLabel?: string;
  requestTvuAuth?: boolean;
  defaultTvuUser?: string;
};

type SavedTvuStatus = {
  linked: boolean;
  tvuUsername?: string;
  studentName?: string | null;
  semesterLabel?: string | null;
  lastSyncedAt?: string;
};

const QUICK_PROMPTS = [
  "Xem lịch học và phòng học của tôi",
  "Danh sách môn học của tôi",
  "Học phí và công nợ hiện tại",
  "Thông báo mới nhất từ ban quản trị",
  "Lịch thi và phòng thi học kỳ này",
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

/** Thử kết nối trực tiếp từ trình duyệt mạng Việt Nam của sinh viên tới ttsv.tvu.edu.vn (đủ 5 nhóm dữ liệu). */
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
      throw new Error(loginJson.message || loginJson.error_description || "Sai tài khoản hoặc mật khẩu ttsv.tvu.edu.vn.");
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

    const [tkbRes, examRes, gradesRes, tuitionRes, noticesRes] = await Promise.all([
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
      fetch(`${base}/srm/w-locdsdiemsinhvien`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          filter: { hien_thi_mon_theo_hkdk: false },
          additional: { paging: { limit: 200, page: 1 }, ordering: [{ name: null, order_type: null }] },
        }),
      }).catch(() => null),
      fetch(`${base}/rms/w-locdstonghophocphisv`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({}),
      }).catch(() => null),
      fetch(`${base}/web/w-locdsthongbao`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          filter: { id: null, is_hien_thi: true },
          additional: { paging: { limit: 10, page: 1 }, ordering: [{ name: "ngay_dang", order_type: 1 }] },
        }),
      }).catch(() => null),
    ]);

    const [tkbJson, examJson, gradesJson, tuitionJson, noticesJson] = await Promise.all([
      tkbRes.json().catch(() => ({})),
      examRes?.json().catch(() => ({})),
      gradesRes?.json().catch(() => ({})),
      tuitionRes?.json().catch(() => ({})),
      noticesRes?.json().catch(() => ({})),
    ]);

    return {
      studentDisplayName: loginJson.name || username,
      semesterLabel,
      tkbData: tkbJson?.data,
      examData: examJson?.data,
      gradesData: gradesJson?.data,
      tuitionData: tuitionJson?.data,
      noticesData: noticesJson?.data,
    };
  }
  throw new Error("CORS_OR_NETWORK");
}

function formatSyncSuccessMessage(d: {
  studentCode: string;
  studentName: string;
  memberId: string | null;
  weekInfo: string;
  saved?: boolean;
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
  cachedData?: {
    subjects?: { name: string }[];
    tuition?: { semester: string; debt: string }[];
    schoolNotices?: { title: string }[];
  };
}): UiMessage {
  const lines: string[] = [
    `✅ **Đã đồng bộ thành công dữ liệu từ https://ttsv.tvu.edu.vn!**`,
    `• **Sinh viên:** **${d.studentName}** (MSSV: **${d.studentCode}**)${d.saved ? " · 🔒 *Đã lưu mã hóa để không hỏi lại lần sau*" : ""}`,
    `• **Đợt học:** ${d.weekInfo}`,
  ];

  if (d.items.length > 0) {
    lines.push(`\n📅 **Lịch học & Phòng học tuần này (${d.items.length} mục):**`);
    for (const s of d.items) {
      lines.push(
        `• **${s.dayOfWeek}** (${s.timeSlot}): **${s.subjectName}** — 📍 Phòng **${s.room}**${s.examDate ? ` | Thi: ${s.examDate} (${s.examRoom ?? s.room})` : ""}`,
      );
    }
  } else {
    lines.push(`\n📅 Tuần này hiện không có tiết học nào trên /#/tkb-tuan.`);
  }

  const subCount = d.cachedData?.subjects?.length ?? 0;
  const tuiCount = d.cachedData?.tuition?.length ?? 0;
  const notCount = d.cachedData?.schoolNotices?.length ?? 0;
  if (subCount > 0 || tuiCount > 0 || notCount > 0) {
    lines.push(
      `\n📦 **Đã đồng bộ thêm:** ${subCount} môn học/điểm · ${tuiCount} kỳ học phí · ${notCount} thông báo từ ban quản trị TVU. Bạn có thể hỏi ngay *"Danh sách môn học"*, *"Học phí"* hoặc *"Thông báo mới nhất"*!`,
    );
  }

  return {
    id: `tvu-ok-${Date.now()}`,
    role: "assistant",
    content: lines.join("\n"),
    navigateTo: d.memberId ? `/thanh-vien/${d.memberId}#lich-hoc` : undefined,
    actionLabel: d.memberId ? `Xem bảng Lịch học & Phòng học trên hồ sơ ${d.studentName}` : undefined,
  };
}

function TvuConsentCard({
  defaultUsername,
  onSynced,
  onDecline,
}: {
  defaultUsername: string;
  onSynced: (msg: UiMessage, tvuUser: string, studentName: string) => void;
  onDecline: () => void;
}) {
  const router = useRouter();
  const [username, setUsername] = useState(defaultUsername);
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (done) return null;

  async function handleSync(e: React.FormEvent) {
    e.preventDefault();
    setSyncing(true);
    setErr(null);

    try {
      let res: Response;
      try {
        const clientPayload = await tryBrowserDirectTvuFetch(username.trim(), password);
        res = await fetch("/api/tvu-sync", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            consent: true,
            remember,
            username: username.trim(),
            password: remember ? password : undefined,
            clientPayload,
          }),
        });
      } catch (browserErr) {
        if (
          browserErr instanceof Error &&
          browserErr.message !== "CORS_OR_NETWORK" &&
          !browserErr.message.includes("Failed to fetch")
        ) {
          setErr(browserErr.message);
          setSyncing(false);
          return;
        }
        res = await fetch("/api/tvu-sync", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            consent: true,
            remember,
            username: username.trim(),
            password,
          }),
        });
      }

      const json = await res.json().catch(() => ({}));
      setPassword("");

      if (!res.ok) {
        setErr(json.error ?? "Không thể lấy dữ liệu từ ttsv.tvu.edu.vn.");
        return;
      }

      setDone(true);
      router.refresh();
      onSynced(formatSyncSuccessMessage(json.data), json.data.studentCode, json.data.studentName);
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
        <span>Kết nối tài khoản ttsv.tvu.edu.vn</span>
      </div>

      <div style={{ display: "grid", gap: 5 }}>
        <label style={{ fontWeight: 650 }}>Tài khoản TVU (MSSV)</label>
        <input
          className="field"
          style={{ height: 34, fontSize: "12.5px" }}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="VD: 117824092"
          required
        />
      </div>

      <div style={{ display: "grid", gap: 5 }}>
        <label style={{ fontWeight: 650 }}>Mật khẩu ttsv.tvu.edu.vn</label>
        <input
          type="password"
          className="field"
          style={{ height: 34, fontSize: "12.5px" }}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Nhập mật khẩu cổng sinh viên..."
          autoComplete="off"
          required
        />
      </div>

      <label style={{ display: "flex", alignItems: "flex-start", gap: 7, fontSize: "11.5px", color: "var(--ink-2)", lineHeight: 1.45 }}>
        <input
          type="checkbox"
          checked={remember}
          onChange={(e) => setRemember(e.target.checked)}
          style={{ marginTop: 2 }}
        />
        <span>
          <b>Lưu tài khoản (mã hóa AES-256)</b> để các lần sau AI tự động tra cứu TKB, Môn học, Học phí &amp; Thông báo mà không hỏi lại.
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
          Hủy
        </button>
        <button type="submit" className="btn btn-sm btn-primary" disabled={syncing}>
          <Lock size={12} />
          <span>{syncing ? "Đang đồng bộ TVU..." : "Đồng ý & Đồng bộ"}</span>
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
  const [refreshingTvu, setRefreshingTvu] = useState(false);
  const [savedTvu, setSavedTvu] = useState<SavedTvuStatus>({ linked: false });

  const welcomeMessage: UiMessage = {
    id: "welcome",
    role: "assistant",
    content: `Xin chào **${userName}**! 👋 Mình là **Trợ lý Học vụ AI lớp DA26TTNT**.\n\nMình có thể giúp bạn xem **Thời khóa biểu tuần, Phòng học, Lịch thi, Danh sách môn học, Học phí & Thông báo mới nhất từ Ban quản trị**.`,
  };

  const [messages, setMessages] = useState<UiMessage[]>([welcomeMessage]);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch("/api/tvu-sync")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.data) setSavedTvu(json.data);
      })
      .catch(() => undefined);
  }, [open]);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages, busy, open]);

  async function handleQuickRefreshSavedTvu() {
    if (refreshingTvu) return;
    setRefreshingTvu(true);
    try {
      const res = await fetch("/api/tvu-sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ useSaved: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { id: `rf-err-${Date.now()}`, role: "assistant", content: `⚠️ ${json.error ?? "Không thể làm mới dữ liệu TVU."}` },
        ]);
        return;
      }
      router.refresh();
      setMessages((prev) => [...prev, formatSyncSuccessMessage(json.data)]);
    } finally {
      setRefreshingTvu(false);
    }
  }

  function handleSwitchTvuAccount() {
    setMessages((prev) => [
      ...prev,
      {
        id: `switch-${Date.now()}`,
        role: "assistant",
        content: `🔄 **Đổi tài khoản TVU:** Nhập MSSV và mật khẩu tài khoản \`ttsv.tvu.edu.vn\` khác bên dưới để kiểm tra:`,
        requestTvuAuth: true,
        defaultTvuUser: "",
      },
    ]);
  }

  async function sendQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || busy) return;

    const userMsg: UiMessage = { id: `u-${Date.now()}`, role: "user", content: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setBusy(true);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: controller.signal,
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
          { id: `e-${Date.now()}`, role: "assistant", content: json.error ?? "Xin lỗi, hiện mình chưa xử lý được câu hỏi này." },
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
        { id: `err-${Date.now()}`, role: "assistant", content: "Máy chủ phản hồi chậm. Bạn thử gửi lại câu hỏi nhé!" },
      ]);
    } finally {
      clearTimeout(timer);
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
            height: "min(630px, calc(100vh - 80px))",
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
              padding: "13px 16px",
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
                  ● Tự động tra cứu CSDL &amp; ttsv.tvu.edu.vn
                </small>
              </div>
            </div>

            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <button
                type="button"
                title="Xóa đoạn chat"
                aria-label="Xóa đoạn chat"
                onClick={() => setMessages([welcomeMessage])}
                style={{
                  height: 30,
                  padding: "0 9px",
                  borderRadius: 8,
                  border: 0,
                  background: "rgba(255,255,255,0.16)",
                  color: "#fff",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: "11px",
                  fontWeight: 650,
                }}
              >
                <Trash2 size={13} />
                <span>Xóa chat</span>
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

          {/* THANH TRẠNG THÁI TÀI KHOẢN TVU ĐÃ LƯU */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              padding: "7px 14px",
              background: savedTvu.linked ? "var(--green-50)" : "#f8fafc",
              borderBottom: "1px solid var(--line)",
              fontSize: "11.5px",
            }}
          >
            {savedTvu.linked ? (
              <>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "var(--green)", fontWeight: 700 }}>
                  <UserCheck size={13} />
                  <span>TVU: {savedTvu.tvuUsername}</span>
                </span>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    disabled={refreshingTvu}
                    onClick={handleQuickRefreshSavedTvu}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      border: "1px solid #bde7d5",
                      background: "#fff",
                      color: "var(--green)",
                      borderRadius: 6,
                      padding: "2px 8px",
                      fontSize: "11px",
                      fontWeight: 700,
                    }}
                  >
                    <RefreshCw size={11} />
                    <span>{refreshingTvu ? "Đang tải..." : "Làm mới"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSwitchTvuAccount}
                    style={{
                      border: "1px solid var(--line)",
                      background: "#fff",
                      color: "var(--ink-2)",
                      borderRadius: 6,
                      padding: "2px 8px",
                      fontSize: "11px",
                      fontWeight: 650,
                    }}
                  >
                    Đổi tài khoản
                  </button>
                </div>
              </>
            ) : (
              <>
                <span className="meta">Chưa liên kết tài khoản ttsv.tvu.edu.vn</span>
                <button
                  type="button"
                  onClick={handleSwitchTvuAccount}
                  style={{
                    border: "1px solid var(--blue-100)",
                    background: "var(--blue-50)",
                    color: "var(--blue)",
                    borderRadius: 6,
                    padding: "2px 8px",
                    fontSize: "11px",
                    fontWeight: 700,
                  }}
                >
                  Kết nối ngay
                </button>
              </>
            )}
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
                    onSynced={(okMsg, tvuUsername, studentName) => {
                      setSavedTvu({ linked: true, tvuUsername, studentName });
                      setMessages((prev) => [...prev, okMsg]);
                    }}
                    onDecline={() =>
                      setMessages((prev) => [
                        ...prev,
                        {
                          id: `decline-${Date.now()}`,
                          role: "assistant",
                          content:
                            "Đã hủy kết nối ttsv.tvu.edu.vn. Bạn vẫn có thể hỏi mình về thông báo lớp, Cố vấn học tập hoặc bấm **Kết nối ngay** bất kỳ lúc nào!",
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
                Đang tra cứu dữ liệu...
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
              placeholder="Hỏi lịch học, môn học, học phí, thông báo, đổi tài khoản..."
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
