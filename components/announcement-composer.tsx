"use client";

import { CheckCircle, Paperclip, Plus, Send, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

const MAX_FILES = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXT = ["pdf", "png", "jpg", "jpeg", "docx", "xlsx", "pptx", "txt"];
const ACCEPT = ALLOWED_EXT.map((e) => `.${e}`).join(",");

const formatSize = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(b / 1024))}KB`);

async function call(url: string, init: RequestInit, fallback: string) {
  const res = await fetch(url, init).catch(() => null);
  if (!res) throw new Error("Không kết nối được máy chủ.");
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? fallback);
  return json.data;
}

export function AnnouncementComposer({ isAdmin }: { isAdmin: boolean }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files];
    const problems: string[] = [];
    for (const f of Array.from(list)) {
      const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
      if (!ALLOWED_EXT.includes(ext)) problems.push(`${f.name}: định dạng không hỗ trợ`);
      else if (f.size === 0) problems.push(`${f.name}: tệp rỗng`);
      else if (f.size > MAX_BYTES) problems.push(`${f.name}: vượt quá 10 MB`);
      else if (next.length >= MAX_FILES) problems.push(`Tối đa ${MAX_FILES} tệp`);
      else if (!next.some((x) => x.name === f.name && x.size === f.size)) next.push(f);
    }
    setFiles(next);
    setErrors((e) => ({ ...e, files: problems.join("; ") }));
    if (fileInput.current) fileInput.current.value = "";
  }

  async function submit(event: React.FormEvent<HTMLFormElement>, publish: boolean) {
    event.preventDefault();
    const form = event.currentTarget;
    const fd = new FormData(form);
    const title = String(fd.get("title") ?? "").trim();
    const content = String(fd.get("content") ?? "").trim();
    const category = String(fd.get("category") ?? "").trim();

    const errs: Record<string, string> = {};
    if (title.length < 3) errs.title = "Tiêu đề cần ít nhất 3 ký tự.";
    else if (title.length > 200) errs.title = "Tiêu đề tối đa 200 ký tự.";
    if (!content) errs.content = "Vui lòng nhập nội dung thông báo.";
    else if (content.length > 20000) errs.content = "Nội dung tối đa 20.000 ký tự.";
    if (!category) errs.category = "Vui lòng chọn danh mục.";
    setErrors(errs);
    setMessage(null);
    if (Object.keys(errs).length) return;

    setPending(true);
    try {
      const created = await call(
        "/api/announcements",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title,
            content,
            category,
            importance: fd.get("urgent") ? "IMPORTANT" : "NORMAL",
            pinned: isAdmin && !!fd.get("pinned"),
          }),
        },
        "Không thể tạo thông báo.",
      );
      const id = created.id as string;

      const failed: string[] = [];
      for (const f of files) {
        const body = new FormData();
        body.append("file", f);
        try {
          await call(`/api/announcements/${id}/attachments`, { method: "POST", body }, "Lỗi tải tệp");
        } catch (e) {
          failed.push(`${f.name} (${e instanceof Error ? e.message : "lỗi"})`);
        }
      }

      let text = "Đã lưu bản nháp.";
      if (publish) {
        await call(
          `/api/announcements/${id}`,
          { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "publish" }) },
          "Đã tạo nhưng chưa đăng được.",
        );
        text = "Đã đăng thông báo thành công.";
      }
      if (failed.length) text += ` Một số tệp chưa tải lên: ${failed.join(", ")}.`;

      setMessage({ ok: failed.length === 0, text });
      form.reset();
      setFiles([]);
      router.refresh();
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : "Đã có lỗi xảy ra." });
    } finally {
      setPending(false);
    }
  }

  const errStyle = { color: "var(--red)", fontSize: "11.5px", marginTop: 4 } as const;
  const label = { fontSize: "12px", fontWeight: 700 } as const;

  return (
    <form id="announcement-composer" className="stack" style={{ gap: 16 }} noValidate onSubmit={(e) => submit(e, true)}>
      <div className="form-row">
        <label htmlFor="ann-title" style={label}>Tiêu đề thông báo *</label>
        <input id="ann-title" name="title" className="field" maxLength={200} aria-invalid={!!errors.title}
          placeholder="Ví dụ: [LỊCH HỌC BỔ SUNG] Môn Trí tuệ Nhân tạo Cơ sở tuần 12..." />
        {errors.title && <div style={errStyle}>{errors.title}</div>}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div className="form-row">
          <label htmlFor="ann-category" style={label}>Phân loại danh mục *</label>
          <select id="ann-category" name="category" className="field" defaultValue="Học tập & Lịch thi">
            <option value="Học tập & Lịch thi">Học tập &amp; Lịch thi</option>
            <option value="Lịch sinh hoạt">Lịch sinh hoạt</option>
            <option value="Hoạt động phong trào">Hoạt động phong trào</option>
            <option value="Học bổng & Học vụ">Học bổng &amp; Học vụ</option>
          </select>
          {errors.category && <div style={errStyle}>{errors.category}</div>}
        </div>
        <div className="form-row">
          <span style={label}>Mức độ ưu tiên hiển thị</span>
          <div style={{ display: "flex", alignItems: "center", gap: 16, background: "#f8fafc", border: "1px solid var(--line)", borderRadius: 8, height: 38, padding: "0 14px" }}>
            <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: "11.5px", cursor: "pointer", color: "var(--red)" }}>
              <input type="checkbox" name="urgent" /> <span>Quan trọng</span>
            </label>
            <label title={isAdmin ? "" : "Chỉ quản trị viên được ghim"} style={{ display: "flex", gap: 6, alignItems: "center", fontSize: "11.5px", cursor: isAdmin ? "pointer" : "not-allowed", opacity: isAdmin ? 1 : 0.5 }}>
              <input type="checkbox" name="pinned" disabled={!isAdmin} /> <span>Ghim đầu trang</span>
            </label>
          </div>
        </div>
      </div>

      <div className="form-row">
        <label htmlFor="ann-content" style={label}>Nội dung chi tiết thông báo *</label>
        <textarea id="ann-content" name="content" className="field area" rows={5} maxLength={20000} aria-invalid={!!errors.content}
          placeholder="Nhập tóm tắt nội dung, giảng đường, thời gian bắt đầu và các yêu cầu chuẩn bị..." />
        {errors.content && <div style={errStyle}>{errors.content}</div>}
      </div>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}
        style={{ background: "#f8fafc", border: "1px dashed #cbd5e1", borderRadius: 10, padding: "12px 16px" }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: "12px" }}>
            <Paperclip size={15} style={{ color: "var(--blue)" }} />
            <span>{files.length ? `Đính kèm ${files.length} tệp` : "Chưa có tệp đính kèm (kéo thả hoặc bấm thêm)"}</span>
          </div>
          <button id="ann-add-file" type="button" className="btn btn-sm" style={{ border: 0, color: "var(--blue)", background: "none" }} onClick={() => fileInput.current?.click()}>
            <Plus size={14} /> Thêm tệp đính kèm
          </button>
          <input ref={fileInput} type="file" multiple accept={ACCEPT} hidden onChange={(e) => addFiles(e.target.files)} />
        </div>
        {files.length > 0 && (
          <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0, display: "grid", gap: 6 }}>
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", background: "#fff", border: "1px solid var(--line)", borderRadius: 6, padding: "6px 10px" }}>
                <span><b>{f.name}</b> <span className="meta">({formatSize(f.size)})</span></span>
                <button type="button" aria-label={`Bỏ ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))} style={{ border: 0, background: "none", cursor: "pointer", color: "var(--muted)" }}>
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="meta" style={{ fontSize: "11px", marginTop: 8 }}>
          Hỗ trợ PDF, PNG, JPG, DOCX, XLSX, PPTX, TXT · tối đa 10 MB/tệp · tối đa {MAX_FILES} tệp.
        </div>
        {errors.files && <div style={errStyle}>{errors.files}</div>}
      </div>

      {message && (
        <div role="status" style={{ display: "flex", gap: 8, alignItems: "center", padding: "10px 12px", borderRadius: 8, fontSize: "12px",
          background: message.ok ? "var(--green-50)" : "#fef2f2", color: message.ok ? "var(--green)" : "var(--red)", border: `1px solid ${message.ok ? "#bbf7d0" : "#fecaca"}` }}>
          {message.ok && <CheckCircle size={15} />} {message.text}
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
        <button id="ann-save-draft" type="button" className="btn" style={{ background: "#fff" }} disabled={pending}
          onClick={(e) => { const f = e.currentTarget.form; if (f) submit({ preventDefault() {}, currentTarget: f } as React.FormEvent<HTMLFormElement>, false); }}>
          Lưu bản nháp
        </button>
        <button id="ann-publish" type="submit" className="btn btn-primary" disabled={pending}>
          <Send size={14} /> {pending ? "Đang xử lý..." : "Đăng thông báo ngay"}
        </button>
      </div>
    </form>
  );
}
