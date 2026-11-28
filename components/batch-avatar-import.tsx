"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Camera,
  CheckCircle,
  AlertTriangle,
  Upload,
  X,
  FileImage,
  Sparkles,
} from "lucide-react";

type MatchResult = {
  memberId: string;
  fullName: string;
  studentCode: string | null;
  filename: string;
  avatarUrl: string;
};

type UnmatchResult = {
  filename: string;
  reason: string;
};

export function BatchAvatarImport() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<{ name: string; url: string; size: number }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<{
    matched: MatchResult[];
    unmatched: UnmatchResult[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleFiles(filesList: FileList | null) {
    if (!filesList) return;
    const valid: File[] = [];
    const prevs: { name: string; url: string; size: number }[] = [];

    Array.from(filesList).forEach((file) => {
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (["png", "jpg", "jpeg"].includes(ext)) {
        valid.push(file);
        prevs.push({
          name: file.name,
          url: URL.createObjectURL(file),
          size: file.size,
        });
      }
    });

    if (valid.length === 0) {
      setError("Vui lòng chọn các tệp ảnh hợp lệ (.png, .jpg, .jpeg).");
      return;
    }

    setError(null);
    setSelectedFiles(valid);
    setPreviews(prevs);
    setResult(null);
  }

  function clearSelected() {
    previews.forEach((p) => URL.revokeObjectURL(p.url));
    setSelectedFiles([]);
    setPreviews([]);
    setResult(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleUpload() {
    if (selectedFiles.length === 0) return;
    setUploading(true);
    setError(null);
    setResult(null);

    try {
      const fd = new FormData();
      selectedFiles.forEach((file) => {
        fd.append("files", file);
      });

      const res = await fetch("/api/members/batch-avatars", {
        method: "POST",
        body: fd,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? "Quá trình tải ảnh gặp lỗi.");
      }

      setResult({
        matched: data.data.matched || [],
        unmatched: data.data.unmatched || [],
      });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Đã xảy ra lỗi khi tải ảnh.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="card excel-guide" style={{ padding: 0, overflow: "hidden" }}>
      <div className="card-head" style={{ padding: "16px 20px" }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <span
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
            <Camera size={18} />
          </span>
          <div>
            <h2 style={{ fontSize: "15px", fontWeight: 750, margin: 0 }}>
              Nhập hàng loạt ảnh đại diện theo tên thành viên
            </h2>
            <p className="meta" style={{ margin: "2px 0 0", fontSize: "12px" }}>
              Tự động ghép ảnh đại diện với sinh viên dựa trên tên file (ví dụ:{" "}
              <code>dang_thanh_toi.jpg</code> hoặc <code>Đặng Thành Tới.png</code> sẽ tự khớp với{" "}
              <b>Đặng Thành Tới</b>).
            </p>
          </div>
        </div>
      </div>

      <div className="card-body stack" style={{ padding: "16px 20px", gap: 14 }}>
        {/* DRAG AND DROP ZONE */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFiles(e.dataTransfer.files);
          }}
          style={{
            border: "1.5px dashed #cbd5e1",
            borderRadius: 10,
            background: "#f8fafc",
            padding: "20px 16px",
            textAlign: "center",
            display: "grid",
            gap: 8,
            justifyItems: "center",
          }}
        >
          <FileImage size={28} style={{ color: "var(--blue)", opacity: 0.8 }} />
          <div>
            <span style={{ fontSize: "13px", fontWeight: 650 }}>
              Kéo thả thư mục / các file ảnh vào đây hoặc bấm nút để chọn
            </span>
            <div className="meta" style={{ fontSize: "11.5px", marginTop: 2 }}>
              Hỗ trợ PNG, JPG, JPEG · Tối đa 5 MB mỗi ảnh · Nhận diện cả tên không dấu (<code>dang_thanh_toi</code>) hoặc mã SV (<code>119526001</code>)
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
            <button
              type="button"
              className="btn btn-sm"
              style={{ background: "#fff", display: "inline-flex", alignItems: "center", gap: 6 }}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} /> Chọn các tệp ảnh
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/jpg"
              hidden
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>
        </div>

        {/* ERROR MESSAGE */}
        {error && (
          <div
            role="alert"
            style={{
              padding: "10px 14px",
              borderRadius: 8,
              fontSize: "12px",
              background: "#fef2f2",
              color: "var(--red)",
              border: "1px solid #fecaca",
            }}
          >
            {error}
          </div>
        )}

        {/* PREVIEW SELECTED FILES */}
        {previews.length > 0 && !result && (
          <div className="stack" style={{ gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12.5px", fontWeight: 700 }}>
                Đã chọn {previews.length} tệp ảnh sẵn sàng tải lên:
              </span>
              <button
                type="button"
                className="btn btn-sm"
                style={{ border: 0, color: "var(--muted)", background: "none" }}
                onClick={clearSelected}
                disabled={uploading}
              >
                <X size={14} /> Hủy chọn
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))",
                gap: 8,
                maxHeight: 220,
                overflowY: "auto",
                padding: "4px",
              }}
            >
              {previews.map((p, idx) => (
                <div
                  key={`${p.name}-${idx}`}
                  style={{
                    background: "#fff",
                    border: "1px solid var(--line)",
                    borderRadius: 8,
                    padding: 8,
                    display: "grid",
                    gap: 6,
                    textAlign: "center",
                    justifyItems: "center",
                  }}
                >
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 8,
                      overflow: "hidden",
                      position: "relative",
                      background: "#f1f5f9",
                    }}
                  >
                    <Image
                      unoptimized
                      src={p.url}
                      alt={p.name}
                      fill
                      style={{ objectFit: "cover" }}
                    />
                  </div>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 600,
                      maxWidth: "100%",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={p.name}
                  >
                    {p.name}
                  </span>
                </div>
              ))}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={uploading}
                onClick={handleUpload}
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <Sparkles size={14} />
                {uploading
                  ? `Đang nhận diện & tải lên (${previews.length} ảnh)...`
                  : `Bắt đầu gán ảnh cho ${previews.length} thành viên`}
              </button>
            </div>
          </div>
        )}

        {/* RESULTS REPORT */}
        {result && (
          <div className="stack" style={{ gap: 12 }}>
            {/* SUCCESS SUMMARY */}
            <div
              style={{
                padding: "12px 16px",
                borderRadius: 8,
                background: "var(--green-50)",
                border: "1px solid #bbf7d0",
                display: "grid",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--green)" }}>
                <CheckCircle size={18} />
                <strong style={{ fontSize: "13px" }}>
                  Đã gán thành công ảnh cho {result.matched.length} thành viên!
                </strong>
              </div>

              {result.matched.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                    marginTop: 4,
                  }}
                >
                  {result.matched.map((m) => (
                    <div
                      key={m.memberId}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        background: "#fff",
                        border: "1px solid #bbf7d0",
                        borderRadius: 20,
                        padding: "3px 10px 3px 4px",
                        fontSize: "11.5px",
                      }}
                    >
                      <div
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: "50%",
                          overflow: "hidden",
                          position: "relative",
                        }}
                      >
                        <Image
                          unoptimized
                          src={m.avatarUrl}
                          alt={m.fullName}
                          fill
                          style={{ objectFit: "cover" }}
                        />
                      </div>
                      <span>
                        <b>{m.fullName}</b>{" "}
                        <span className="meta">({m.filename})</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* UNMATCHED WARNING */}
            {result.unmatched.length > 0 && (
              <div
                style={{
                  padding: "12px 16px",
                  borderRadius: 8,
                  background: "#fffbeb",
                  border: "1px solid #fde68a",
                  display: "grid",
                  gap: 6,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#b45309" }}>
                  <AlertTriangle size={18} />
                  <strong style={{ fontSize: "13px" }}>
                    {result.unmatched.length} tệp không khớp thành viên nào:
                  </strong>
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: "12px", color: "#92400e" }}>
                  {result.unmatched.map((u, i) => (
                    <li key={i}>
                      <b>{u.filename}</b>: {u.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: "#fff" }}
                onClick={clearSelected}
              >
                Chọn đợt ảnh khác
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
