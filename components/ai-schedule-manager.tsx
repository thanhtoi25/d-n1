"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import type { AiTopic } from "@prisma/client";
import { Download, FileUp, Plus, RefreshCw, Trash2 } from "lucide-react";

type ScheduleRow = {
  id: string;
  studentCode: string | null;
  subjectCode: string | null;
  groupCode: string | null;
  subjectName: string;
  dayOfWeek: string;
  timeSlot: string;
  room: string;
  lecturer: string | null;
  examDate: string | null;
  examTime: string | null;
  examRoom: string | null;
  note: string | null;
};

type KnowledgeRow = {
  id: string;
  topic: AiTopic;
  title: string;
  content: string;
  active: boolean;
};

const TOPIC_OPTIONS: { value: AiTopic; label: string }[] = [
  { value: "SCHEDULE", label: "Lịch học / Thời khóa biểu" },
  { value: "EXAM", label: "Lịch thi / Quy định phòng thi" },
  { value: "ACADEMIC", label: "Quy chế & Học vụ" },
  { value: "FAQ", label: "Hướng dẫn & Sơ đồ phòng học" },
];

export function AiScheduleManager({
  schedules,
  knowledge,
}: {
  schedules: ScheduleRow[];
  knowledge: KnowledgeRow[];
}) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [replaceAll, setReplaceAll] = useState(true);
  const [fileMsg, setFileMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [addingSched, setAddingSched] = useState(false);
  const [schedMsg, setSchedMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [addingKnow, setAddingKnow] = useState(false);
  const [knowMsg, setKnowMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  function downloadSampleExcel() {
    const sample = [
      {
        "MSSV": "",
        "Mã MH": "220101",
        "Nhóm": "01",
        "Tên môn học": "Nhập môn Trí tuệ Nhân tạo",
        "Thứ": "Thứ 2",
        "Tiết / Giờ học": "Tiết 1–4 (07:00 - 10:35)",
        "Phòng học": "C71.201",
        "Giảng viên": "ThS. Võ Thành C",
        "Ngày thi": "12/01/2027",
        "Giờ thi": "07:30 - 09:00",
        "Phòng thi": "C71.301",
        "Ghi chú": "Để trống cột MSSV nếu áp dụng cho cả lớp DA26TTNT",
      },
      {
        "MSSV": "119526039",
        "Mã MH": "220199",
        "Nhóm": "02",
        "Tên môn học": "Thực tập Đồ án Cơ sở AI (Lịch riêng SV)",
        "Thứ": "Thứ 7",
        "Tiết / Giờ học": "08:00 - 11:00",
        "Phòng học": "Lab AI C71.402",
        "Giảng viên": "TS. Nguyễn Minh Khoa",
        "Ngày thi": "25/01/2027",
        "Giờ thi": "08:00 - 10:00",
        "Phòng thi": "Lab AI C71.402",
        "Ghi chú": "Điền MSSV nếu là môn học riêng của sinh viên đó",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "LichHoc_LichThi");
    XLSX.writeFile(wb, "Mau_Lich_Hoc_Lich_Thi_DA26TTNT.xlsx");
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFileMsg(null);

    const fd = new FormData();
    fd.append("file", file);
    fd.append("replaceAll", String(replaceAll));

    try {
      const res = await fetch("/api/schedules", { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFileMsg({ type: "err", text: json.error ?? "Không thể nhập tệp lịch học." });
      } else {
        setFileMsg({
          type: "ok",
          text: `Đã nạp thành công ${json.data?.imported ?? 0} dòng lịch học & lịch thi cho Trợ lý AI và Hồ sơ sinh viên!`,
        });
        router.refresh();
      }
    } catch {
      setFileMsg({ type: "err", text: "Không kết nối được máy chủ." });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleReloadBuiltIn() {
    if (!window.confirm("Nạp lại dữ liệu mẫu từ file gốc data/du-lieu-lich-hoc-lich-thi.json?")) return;
    setUploading(true);
    setFileMsg(null);
    try {
      const res = await fetch("/api/schedules", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "reload-default" }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setFileMsg({ type: "ok", text: `Đã khôi phục ${json.data?.imported ?? 0} lịch học từ tệp dữ liệu gốc!` });
        router.refresh();
      } else {
        setFileMsg({ type: "err", text: json.error ?? "Không thể nạp lại tệp gốc." });
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleAddSchedule(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const body = Object.fromEntries(fd.entries());

    setAddingSched(true);
    setSchedMsg(null);
    try {
      const res = await fetch("/api/schedules", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSchedMsg({ type: "err", text: json.error ?? "Dữ liệu không hợp lệ." });
        return;
      }
      setSchedMsg({ type: "ok", text: "Đã thêm lịch học / phòng học mới!" });
      form.reset();
      router.refresh();
    } finally {
      setAddingSched(false);
    }
  }

  async function handleDeleteSchedule(id: string, subjectName: string) {
    if (!window.confirm(`Xóa lịch môn "${subjectName}"?`)) return;
    await fetch(`/api/schedules/${id}`, { method: "DELETE" });
    router.refresh();
  }

  async function handleAddKnowledge(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const body = {
      topic: String(fd.get("topic") ?? "FAQ"),
      title: String(fd.get("title") ?? ""),
      content: String(fd.get("content") ?? ""),
      active: true,
    };
    setAddingKnow(true);
    setKnowMsg(null);
    try {
      const res = await fetch("/api/ai-knowledge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setKnowMsg({ type: "err", text: json.error ?? "Không thể lưu nội dung tư vấn." });
        return;
      }
      setKnowMsg({ type: "ok", text: "Đã bổ sung kiến thức tư vấn cho Trợ lý AI!" });
      form.reset();
      router.refresh();
    } finally {
      setAddingKnow(false);
    }
  }

  async function handleDeleteKnowledge(id: string, title: string) {
    if (!window.confirm(`Xóa mục tư vấn "${title}"?`)) return;
    await fetch(`/api/ai-knowledge/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="stack" style={{ gap: 22 }}>
      {/* 1. NHẬP TỪ FILE DỮ LIỆU CÓ SẴN (.XLSX, .CSV, .JSON) */}
      <section className="card excel-guide">
        <div className="card-head">
          <div>
            <h2>1. Cung cấp File Dữ liệu Lịch học, Phòng học & Lịch thi cho AI</h2>
            <p className="meta">
              Tệp dữ liệu gốc mặc định đặt tại <code>data/du-lieu-lich-hoc-lich-thi.json</code>. Quản trị viên có thể tải lên file Excel / CSV / JSON mới để cập nhật đồng thời cho <b>Chatbox AI</b> và <b>Trang hồ sơ của từng sinh viên</b>.
            </p>
          </div>
        </div>
        <div className="card-body stack">
          <div className="notice">
            <strong>Mẹo phân lịch chung & lịch riêng từng sinh viên:</strong> Để trống cột <b>MSSV</b> nếu môn học áp dụng cho toàn lớp DA26TTNT; điền <b>MSSV</b> (VD: <code>119526039</code>) nếu là môn học / phòng học riêng của sinh viên đó.
          </div>

          <div className="row-actions" style={{ justifyContent: "space-between" }}>
            <label className="check-row" style={{ fontSize: "13px" }}>
              <input
                type="checkbox"
                checked={replaceAll}
                onChange={(e) => setReplaceAll(e.target.checked)}
              />
              <span>Thay thế toàn bộ lịch cũ bằng dữ liệu trong file mới tải lên</span>
            </label>

            <div className="row-actions">
              <button type="button" className="btn btn-sm" onClick={downloadSampleExcel}>
                <Download size={14} />
                <span>Tải file Excel mẫu (.xlsx)</span>
              </button>

              <button type="button" className="btn btn-sm" onClick={handleReloadBuiltIn} disabled={uploading}>
                <RefreshCw size={14} />
                <span>Khôi phục từ file gốc có sẵn</span>
              </button>

              <label className="btn btn-sm btn-primary" style={{ cursor: uploading ? "wait" : "pointer" }}>
                <FileUp size={14} />
                <span>{uploading ? "Đang nạp file..." : "Tải lên File Lịch học (.xlsx / .csv / .json)"}</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv,.json"
                  hidden
                  disabled={uploading}
                  onChange={handleFileUpload}
                />
              </label>
            </div>
          </div>

          {fileMsg && (
            <div className={fileMsg.type === "ok" ? "success" : "error"} role="status">
              {fileMsg.text}
            </div>
          )}
        </div>
      </section>

      {/* 2. BẢNG LỊCH HỌC, PHÒNG HỌC & LỊCH THI ĐANG ÁP DỤNG */}
      <section className="card">
        <div className="card-head">
          <h2>2. Lịch học, Phòng học & Lịch thi hiện hành ({schedules.length} học phần)</h2>
        </div>
        <div className="card-body stack" style={{ gap: 18 }}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Áp dụng</th>
                  <th>Thứ & Giờ học</th>
                  <th>Môn học</th>
                  <th>Phòng học</th>
                  <th>Giảng viên</th>
                  <th>Lịch thi & Phòng thi</th>
                  <th>Xóa</th>
                </tr>
              </thead>
              <tbody>
                {schedules.map((s) => (
                  <tr key={s.id}>
                    <td>
                      {s.studentCode ? (
                        <span className="badge violet">SV: {s.studentCode}</span>
                      ) : (
                        <span className="badge green">Cả lớp DA26TTNT</span>
                      )}
                    </td>
                    <td>
                      <strong>{s.dayOfWeek}</strong>
                      <div className="meta">{s.timeSlot}</div>
                    </td>
                    <td>
                      <strong>{s.subjectName}</strong>
                      {s.subjectCode && <div className="meta">Mã MH: {s.subjectCode}{s.groupCode ? ` · Nhóm ${s.groupCode}` : ""}</div>}
                    </td>
                    <td>
                      <span className="badge" style={{ background: "var(--blue-50)", color: "var(--blue)", fontWeight: 700 }}>
                        📍 {s.room}
                      </span>
                    </td>
                    <td>{s.lecturer ?? "—"}</td>
                    <td>
                      {s.examDate ? (
                        <>
                          <strong>{s.examDate}</strong> ({s.examTime ?? "—"})
                          <div className="meta">Phòng thi: {s.examRoom ?? s.room}</div>
                        </>
                      ) : (
                        <span className="meta">Chưa xếp lịch thi</span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ color: "var(--red)" }}
                        onClick={() => handleDeleteSchedule(s.id, s.subjectName)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* FORM THÊM NHANH 1 MÔN / PHÒNG HỌC */}
          <details>
            <summary className="btn btn-sm btn-soft" style={{ width: "max-content", cursor: "pointer" }}>
              <Plus size={14} /> Thêm thủ công 1 dòng Lịch học / Phòng học / Lịch thi
            </summary>
            <form onSubmit={handleAddSchedule} className="stack-form" style={{ marginTop: 14, padding: 16, background: "#f8fafc", borderRadius: 12, border: "1px solid var(--line)" }}>
              <div className="member-form-grid">
                <div className="form-row">
                  <label>Tên môn học *</label>
                  <input name="subjectName" className="field" required placeholder="VD: Nhập môn Trí tuệ Nhân tạo" />
                </div>
                <div className="form-row">
                  <label>MSSV riêng (để trống = toàn lớp)</label>
                  <input name="studentCode" className="field" placeholder="Để trống hoặc nhập MSSV..." />
                </div>
                <div className="form-row">
                  <label>Mã môn học</label>
                  <input name="subjectCode" className="field" placeholder="VD: 220101" />
                </div>
                <div className="form-row">
                  <label>Giảng viên</label>
                  <input name="lecturer" className="field" placeholder="VD: ThS. Võ Thành C" />
                </div>
                <div className="form-row">
                  <label>Thứ học *</label>
                  <input name="dayOfWeek" className="field" required placeholder="VD: Thứ 2" />
                </div>
                <div className="form-row">
                  <label>Tiết / Giờ học *</label>
                  <input name="timeSlot" className="field" required placeholder="VD: Tiết 1–4 (07:00 - 10:35)" />
                </div>
                <div className="form-row">
                  <label>Phòng học *</label>
                  <input name="room" className="field" required placeholder="VD: C71.201" />
                </div>
                <div className="form-row">
                  <label>Ngày thi (nếu có)</label>
                  <input name="examDate" className="field" placeholder="VD: 12/01/2027" />
                </div>
                <div className="form-row">
                  <label>Giờ thi</label>
                  <input name="examTime" className="field" placeholder="VD: 07:30 - 09:00" />
                </div>
                <div className="form-row">
                  <label>Phòng thi</label>
                  <input name="examRoom" className="field" placeholder="VD: C71.301" />
                </div>
              </div>
              <div className="form-row">
                <label>Ghi chú</label>
                <input name="note" className="field" placeholder="VD: Mang theo laptop thực hành..." />
              </div>
              {schedMsg && <div className={schedMsg.type === "ok" ? "success" : "error"}>{schedMsg.text}</div>}
              <div>
                <button type="submit" className="btn btn-primary" disabled={addingSched}>
                  {addingSched ? "Đang lưu..." : "Lưu dòng lịch học"}
                </button>
              </div>
            </form>
          </details>
        </div>
      </section>

      {/* 3. KHO TRI THỨC TƯ VẤN BỔ SUNG CHO TRỢ LÝ AI */}
      <section className="card">
        <div className="card-head">
          <div>
            <h2>3. Dữ liệu Quy chế, Phòng ốc & Câu hỏi thường gặp cho AI ({knowledge.length})</h2>
            <p className="meta">Bổ sung các quy định thi cử, sơ đồ tòa nhà, học bổng... để AI trả lời khi sinh viên hỏi.</p>
          </div>
        </div>
        <div className="card-body stack" style={{ gap: 16 }}>
          {knowledge.map((k) => (
            <div
              key={k.id}
              style={{
                padding: "14px 16px",
                borderRadius: 12,
                border: "1px solid var(--line)",
                background: "#f8fafc",
                display: "flex",
                justifyContent: "space-between",
                gap: 14,
                alignItems: "flex-start",
              }}
            >
              <div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
                  <span className="badge">{k.topic}</span>
                  <strong>{k.title}</strong>
                </div>
                <p style={{ fontSize: "12.5px", color: "var(--ink-2)", whiteSpace: "pre-line", lineHeight: 1.6, margin: 0 }}>
                  {k.content}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                style={{ color: "var(--red)", flex: "none" }}
                onClick={() => handleDeleteKnowledge(k.id, k.title)}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}

          <form onSubmit={handleAddKnowledge} className="stack-form" style={{ paddingTop: 10, borderTop: "1px solid var(--line)" }}>
            <strong style={{ fontSize: "14px" }}>Thêm mục kiến thức tư vấn mới cho AI</strong>
            <div className="member-form-grid">
              <div className="form-row">
                <label>Chủ đề</label>
                <select name="topic" className="field" defaultValue="FAQ">
                  {TOPIC_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <label>Tiêu đề câu hỏi / quy định *</label>
                <input name="title" className="field" required placeholder="VD: Quy định cộng điểm rèn luyện HK1" />
              </div>
            </div>
            <div className="form-row">
              <label>Nội dung chi tiết để AI tư vấn *</label>
              <textarea name="content" className="field area" rows={3} required placeholder="Nhập nội dung hướng dẫn cụ thể..." />
            </div>
            {knowMsg && <div className={knowMsg.type === "ok" ? "success" : "error"}>{knowMsg.text}</div>}
            <div>
              <button type="submit" className="btn btn-primary" disabled={addingKnow}>
                {addingKnow ? "Đang thêm..." : "Bổ sung vào CSDL của AI"}
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
