"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { List, Search, X } from "lucide-react";
import { MemberAvatar } from "@/components/member-avatar";
import { removeVietnameseTones } from "@/lib/utils";

export type DirectoryMember = {
  id: string;
  studentCode: string | null;
  fullName: string;
  gender: string | null;
  avatarUrl: string | null;
  birthDate: string | null;
  publicEmail: string | null;
  positions: { id: string; title: string; duties: string | null }[];
};

function isFemaleMember(m: { fullName: string; gender?: string | null }) {
  return m.gender
    ? m.gender === "Nữ"
    : m.fullName.includes("Vy") || m.fullName.includes("Thy") || /\bThị\b/i.test(m.fullName);
}

export function MembersDirectory({
  members,
  initialTab = "all",
  initialQuery = "",
}: {
  members: DirectoryMember[];
  initialTab?: string;
  initialQuery?: string;
}) {
  const [tab, setTab] = useState<string>(initialTab);
  const [q, setQ] = useState<string>(initialQuery);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setQ(initialQuery);
  }, [initialQuery]);

  const totalMembers = members.length;
  const officerMembersCount = members.filter((m) => m.positions.length > 0).length;
  const regularMembersCount = Math.max(0, totalMembers - officerMembersCount);

  // 1. Lọc theo tab
  let displayItems = members;
  if (tab === "bcs") {
    displayItems = displayItems.filter((m) => m.positions.length > 0);
  } else if (tab === "member") {
    displayItems = displayItems.filter((m) => m.positions.length === 0);
  }

  // 2. Lọc tức thì (live search) chuẩn tiếng Việt có dấu & không dấu, MSSV, chức vụ, giới tính, email
  const trimmed = q.trim();
  if (trimmed) {
    const normQuery = removeVietnameseTones(trimmed);
    const queryWords = normQuery.split(/\s+/).filter(Boolean);

    displayItems = displayItems.filter((m) => {
      const genderLabel = isFemaleMember(m) ? "Nữ" : "Nam";
      const posTitles = m.positions.map((p) => p.title).join(" ");
      const roleTag = m.positions.length > 0 ? "Ban cán sự BCS" : "Thành viên";
      const searchable = removeVietnameseTones(
        `${m.fullName} ${m.studentCode ?? ""} ${m.publicEmail ?? ""} ${posTitles} ${roleTag} ${genderLabel}`
      );
      return queryWords.every((w) => searchable.includes(w));
    });
  }

  return (
    <>
      {/* FILTER CARD & TABS */}
      <div className="filter-card">
        <div className="row">
          {/* TABS */}
          <div className="tabs">
            <button
              type="button"
              onClick={() => setTab("all")}
              className={`tab ${tab === "all" ? "active" : ""}`}
              style={{ background: tab === "all" ? undefined : "transparent", cursor: "pointer" }}
            >
              <span>Tất cả</span>
              <span className="count">({totalMembers})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("bcs")}
              className={`tab ${tab === "bcs" ? "active" : ""}`}
              style={{ background: tab === "bcs" ? undefined : "transparent", cursor: "pointer" }}
            >
              <span>Ban cán sự</span>
              <span className="count">({officerMembersCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("member")}
              className={`tab ${tab === "member" ? "active" : ""}`}
              style={{ background: tab === "member" ? undefined : "transparent", cursor: "pointer" }}
            >
              <span>Thành viên</span>
              <span className="count">({regularMembersCount})</span>
            </button>
          </div>

          {/* LIVE SEARCH INPUT */}
          <form
            onSubmit={(e) => e.preventDefault()}
            style={{ display: "flex", gap: 8, flex: 1, maxWidth: 380, marginLeft: "auto" }}
          >
            <div className="search" style={{ width: "100%", height: 36, background: "#f8fafc", position: "relative" }}>
              <Search size={14} />
              <input
                name="q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm theo họ tên, MSSV, chức vụ..."
                aria-label="Lọc họ tên, MSSV hoặc chức vụ"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => setQ("")}
                  aria-label="Xóa tìm kiếm"
                  style={{ border: 0, background: "none", color: "var(--muted)", display: "inline-flex", padding: 2 }}
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="view-toggle">
              <span className="active" style={{ padding: "6px 9px", display: "grid", placeItems: "center" }}>
                <List size={15} />
              </span>
            </div>
          </form>
        </div>
      </div>

      {/* MEMBERS DATA TABLE */}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th style={{ width: 48, textAlign: "center" }}>STT</th>
              <th style={{ width: 110 }}>MÃ SV</th>
              <th>HỌ VÀ TÊN</th>
              <th style={{ width: 90 }}>GIỚI TÍNH</th>
              <th style={{ width: 120 }}>NGÀY SINH</th>
              <th style={{ width: 200 }}>CHỨC VỤ PHỤ TRÁCH</th>
              <th style={{ width: 130 }}>HỒ SƠ HỌC VỤ</th>
              <th style={{ width: 80, textAlign: "center" }}>CHI TIẾT</th>
            </tr>
          </thead>
          <tbody>
            {displayItems.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: "center", padding: "30px", color: "var(--muted)" }}>
                  Không tìm thấy thành viên nào phù hợp với từ khóa &quot;{q}&quot;.
                </td>
              </tr>
            ) : (
              displayItems.map((m, i) => {
                const isOfficer = m.positions.length > 0;
                const isFemale = isFemaleMember(m);

                return (
                  <tr key={m.id}>
                    <td style={{ textAlign: "center", fontFamily: "var(--mono)", color: "var(--muted)", fontSize: "11px" }}>
                      {String(i + 1).padStart(2, "0")}
                    </td>
                    <td className="code" style={{ fontWeight: 600 }}>
                      {m.studentCode ?? "—"}
                    </td>
                    <td>
                      <div className="member-cell">
                        <MemberAvatar
                          name={m.fullName}
                          avatarUrl={m.avatarUrl}
                          size={40}
                          className={isOfficer ? "officer" : isFemale ? "female" : ""}
                        />
                        <Link href={`/thanh-vien/${m.id}`} style={{ fontWeight: 650 }}>
                          {m.fullName}
                        </Link>
                      </div>
                    </td>
                    <td>
                      {isFemale ? (
                        <span className="badge green" style={{ padding: "2px 7px", fontSize: "10px" }}>
                          Nữ
                        </span>
                      ) : (
                        <span className="badge gray" style={{ padding: "2px 7px", fontSize: "10px" }}>
                          Nam
                        </span>
                      )}
                    </td>
                    <td style={{ fontFamily: "var(--mono)", fontSize: "11.5px", color: "var(--ink-2)" }}>
                      {m.birthDate || "—"}
                    </td>
                    <td>
                      {isOfficer ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                          {m.positions.map((pos) => (
                            <span
                              key={pos.id}
                              className="badge"
                              style={{ background: "var(--blue)", color: "#fff", padding: "3px 8px" }}
                            >
                              ★ {pos.title}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="badge outline" style={{ color: "var(--muted)" }}>
                          Thành viên
                        </span>
                      )}
                    </td>
                    <td>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          color: "var(--green)",
                          fontSize: "11.5px",
                          fontWeight: 600,
                        }}
                      >
                        <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--green)" }} />
                        Đầy đủ
                      </span>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <Link
                        href={`/thanh-vien/${m.id}`}
                        className="btn btn-sm"
                        style={{ color: "var(--blue)", background: "var(--blue-50)", border: "none", padding: "3px 9px" }}
                      >
                        Chi tiết
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        <div className="table-foot">
          <span>
            Hiển thị {displayItems.length} trên tổng số {totalMembers} sinh viên
          </span>
          <span style={{ fontFamily: "var(--mono)", fontSize: "11px" }}>
            Khóa tuyển sinh: K26 (2026) • Mã chuyên ngành: 7480107
          </span>
        </div>
      </div>
    </>
  );
}
