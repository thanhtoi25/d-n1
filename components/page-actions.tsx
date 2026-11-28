"use client";

import { useState } from "react";
import { Check, Copy, Download, FileSpreadsheet, Printer } from "lucide-react";

export function PrintButton({
  label,
  className = "btn",
  style,
  iconSize = 15,
  showDownloadIcon = false,
}: {
  label?: string;
  className?: string;
  style?: React.CSSProperties;
  iconSize?: number;
  showDownloadIcon?: boolean;
}) {
  return (
    <button
      type="button"
      className={className}
      style={style}
      onClick={() => {
        if (typeof window !== "undefined") window.print();
      }}
      title={label || "In trang"}
    >
      {showDownloadIcon ? (
        <>
          <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
            <Download size={iconSize} /> {label}
          </span>
          <Download size={iconSize - 1} />
        </>
      ) : (
        <>
          <Printer size={iconSize} />
          {label && <span>{label}</span>}
        </>
      )}
    </button>
  );
}

export type ExportMemberRow = {
  stt: number;
  studentCode: string;
  fullName: string;
  gender: string;
  birthDate: string;
  position: string;
  email: string;
};

export function ExportMembersExcelButton({ rows }: { rows: ExportMemberRow[] }) {
  function handleExport() {
    const headers = ["STT", "Mã SV", "Họ và tên", "Giới tính", "Ngày sinh", "Chức vụ", "Email"];
    const escapeCsv = (val: string | number) => {
      const s = String(val ?? "").replace(/"/g, '""');
      return `"${s}"`;
    };
    const lines = [
      headers.map(escapeCsv).join(","),
      ...rows.map((r) =>
        [
          String(r.stt).padStart(2, "0"),
          r.studentCode,
          r.fullName,
          r.gender,
          r.birthDate,
          r.position,
          r.email,
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];
    const csvContent = "\uFEFF" + lines.join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Danh_sach_lop_DA26TTNT.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <button className="btn" style={{ background: "#fff" }} type="button" onClick={handleExport}>
      <FileSpreadsheet size={15} style={{ color: "var(--green)" }} />
      Xuất dữ liệu Excel
    </button>
  );
}

export function CopyEmailButton({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(email);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      style={{ border: 0, background: "none", padding: 2, display: "inline-flex", alignItems: "center", cursor: "pointer" }}
      title="Sao chép email"
    >
      {copied ? <Check size={13} style={{ color: "var(--green)" }} /> : <Copy size={13} style={{ color: "var(--muted)" }} />}
    </button>
  );
}
