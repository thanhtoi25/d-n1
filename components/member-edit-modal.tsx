"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Award, ExternalLink, Pencil, ShieldCheck, Trash2, UserCog, X } from "lucide-react";
import { MemberAvatarUpload } from "@/components/member-avatar-upload";

export type EditableMember = {
  id: string;
  studentCode: string | null;
  fullName: string;
  gender: string | null;
  avatarUrl: string | null;
  publicEmail: string | null;
  publicPhone: string | null;
  bio: string | null;
  birthDate: string | null;
  residence: string | null;
  attendanceScore: number | null;
  rewardScore: number | null;
  positions: { id: string; title: string; duties: string | null }[];
};

export function MemberEditModal({
  member,
  positionOptions,
}: {
  member: EditableMember;
  positionOptions: { value: string; label: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"profile" | "scores" | "positions">("profile");

  // Trạng thái lưu hồ sơ
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Trạng thái lưu điểm
  const [savingScores, setSavingScores] = useState(false);
  const [scoresMsg, setScoresMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Trạng thái phân công BCS
  const [savingPos, setSavingPos] = useState(false);
  const [removingPosId, setRemovingPosId] = useState<string | null>(null);
  const [posMsg, setPosMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Trạng thái xóa thành viên
  const [deleting, setDeleting] = useState(false);

  const defaultGender =
    member.gender ?? (member.fullName.includes("Vy") || member.fullName.includes("Thy") ? "Nữ" : "Nam");

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function openModal() {
    setProfileMsg(null);
    setScoresMsg(null);
    setPosMsg(null);
    setOpen(true);
  }

  async function handleSaveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body: Record<string, unknown> = {
      fullName: String(fd.get("fullName") ?? "").trim(),
      studentCode: String(fd.get("studentCode") ?? "").trim() || null,
      gender: String(fd.get("gender") ?? "").trim() || null,
      birthDate: String(fd.get("birthDate") ?? "").trim() || "",
      publicEmail: String(fd.get("publicEmail") ?? "").trim() || "",
      publicPhone: String(fd.get("publicPhone") ?? "").trim() || null,
      residence: String(fd.get("residence") ?? "").trim() || null,
      bio: String(fd.get("bio") ?? "").trim() || null,
    };

    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await fetch(`/api/members/${member.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = Array.isArray(json.details)
          ? (json.details as { message: string }[]).map((d) => d.message).join("; ")
          : "";
        setProfileMsg({ type: "err", text: detail || json.error || "Không thể lưu thông tin thành viên." });
        return;
      }
      setProfileMsg({ type: "ok", text: "Đã lưu thông tin hồ sơ thành công!" });
      router.refresh();
    } catch {
      setProfileMsg({ type: "err", text: "Không kết nối được máy chủ." });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveScores(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = {
      attendanceScore: String(fd.get("attendanceScore") ?? "").trim(),
      rewardScore: String(fd.get("rewardScore") ?? "").trim(),
    };

    setSavingScores(true);
    setScoresMsg(null);
    try {
      const res = await fetch(`/api/members/${member.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = Array.isArray(json.details)
          ? (json.details as { message: string }[]).map((d) => d.message).join("; ")
          : "";
        setScoresMsg({ type: "err", text: detail || json.error || "Không thể lưu điểm." });
        return;
      }
      setScoresMsg({ type: "ok", text: "Đã cập nhật điểm chuyên cần & khen thưởng!" });
      router.refresh();
    } catch {
      setScoresMsg({ type: "err", text: "Không kết nối được máy chủ." });
    } finally {
      setSavingScores(false);
    }
  }

  async function handleAddPosition(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const body: Record<string, unknown> = {
      memberId: member.id,
      title: String(fd.get("title") ?? "").trim(),
    };
    const duties = String(fd.get("duties") ?? "").trim();
    const publicEmail = String(fd.get("publicEmail") ?? "").trim();
    if (duties) body.duties = duties;
    if (publicEmail) body.publicEmail = publicEmail;

    setSavingPos(true);
    setPosMsg(null);
    try {
      const res = await fetch("/api/positions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPosMsg({ type: "err", text: json.error || "Không thể gán chức vụ." });
        return;
      }
      setPosMsg({ type: "ok", text: `Đã gán chức vụ "${body.title}" thành công!` });
      form.reset();
      router.refresh();
    } catch {
      setPosMsg({ type: "err", text: "Không kết nối được máy chủ." });
    } finally {
      setSavingPos(false);
    }
  }

  async function handleRemovePosition(posId: string, title: string) {
    if (!window.confirm(`Gỡ chức vụ "${title}" của ${member.fullName}?`)) return;
    setRemovingPosId(posId);
    setPosMsg(null);
    try {
      const res = await fetch(`/api/positions/${posId}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPosMsg({ type: "err", text: json.error || "Không thể gỡ chức vụ." });
        return;
      }
      setPosMsg({ type: "ok", text: `Đã gỡ chức vụ "${title}".` });
      router.refresh();
    } catch {
      setPosMsg({ type: "err", text: "Không kết nối được máy chủ." });
    } finally {
      setRemovingPosId(null);
    }
  }

  async function handleDeleteMember() {
    if (!window.confirm(`Xóa thành viên "${member.fullName}"? Thao tác này không thể hoàn tác.`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/members/${member.id}`, { method: "DELETE" });
      if (res.ok) {
        setOpen(false);
        router.refresh();
      } else {
        const json = await res.json().catch(() => ({}));
        window.alert(json.error || "Không thể xóa thành viên.");
      }
    } catch {
      window.alert("Không kết nối được máy chủ.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-sm btn-soft" onClick={openModal}>
        <Pencil size={12} />
        <span>Chỉnh sửa</span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`modal-title-${member.id}`}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div className="modal-dialog">
              {/* HEADER */}
              <div className="modal-header">
                <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
                  {member.avatarUrl ? (
                    <Image
                      unoptimized
                      src={member.avatarUrl}
                      alt={`Ảnh ${member.fullName}`}
                      width={56}
                      height={56}
                      className="modal-avatar"
                    />
                  ) : (
                    <span className="modal-avatar modal-avatar-empty">
                      {member.fullName.trim().charAt(0).toUpperCase()}
                    </span>
                  )}

                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <h2 id={`modal-title-${member.id}`} style={{ fontSize: "18px", fontWeight: 800, margin: 0 }}>
                        {member.fullName}
                      </h2>
                      <span className={`badge ${defaultGender === "Nữ" ? "green" : "gray"}`}>{defaultGender}</span>
                      {member.positions.map((p) => (
                        <span key={p.id} className="badge" style={{ background: "var(--blue)", color: "#fff" }}>
                          ★ {p.title}
                        </span>
                      ))}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 4, flexWrap: "wrap" }}>
                      <span className="meta" style={{ fontFamily: "var(--mono)", fontSize: "12px" }}>
                        MSSV: <b style={{ color: "var(--ink)" }}>{member.studentCode || "Chưa cập nhật"}</b>
                      </span>
                      <Link
                        href={`/thanh-vien/${member.id}`}
                        onClick={() => setOpen(false)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          fontSize: "12px",
                          fontWeight: 600,
                          color: "var(--blue)",
                        }}
                      >
                        Xem trang hồ sơ <ExternalLink size={12} />
                      </Link>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setOpen(false)}
                  aria-label="Đóng hộp thoại"
                >
                  <X size={18} />
                </button>
              </div>

              {/* NAVIGATION TABS */}
              <div className="modal-tabs">
                <button
                  type="button"
                  className={`modal-tab ${activeTab === "profile" ? "active" : ""}`}
                  onClick={() => setActiveTab("profile")}
                >
                  <UserCog size={15} />
                  <span>Hồ sơ & Ảnh đại diện</span>
                </button>
                <button
                  type="button"
                  className={`modal-tab ${activeTab === "scores" ? "active" : ""}`}
                  onClick={() => setActiveTab("scores")}
                >
                  <Award size={15} />
                  <span>Chuyên cần & Khen thưởng</span>
                </button>
                <button
                  type="button"
                  className={`modal-tab ${activeTab === "positions" ? "active" : ""}`}
                  onClick={() => setActiveTab("positions")}
                >
                  <ShieldCheck size={15} />
                  <span>Phân công Ban cán sự ({member.positions.length})</span>
                </button>
              </div>

              {/* BODY */}
              <div className="modal-body">
                {activeTab === "profile" && (
                  <div className="stack" style={{ gap: 18 }}>
                    {/* AVATAR UPLOAD BAR */}
                    <div className="modal-subcard" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
                      <div>
                        <strong style={{ fontSize: "13.5px", display: "block", marginBottom: 2 }}>Ảnh đại diện sinh viên</strong>
                        <span className="meta" style={{ fontSize: "12px" }}>Hỗ trợ ảnh PNG hoặc JPEG rõ mặt, dung lượng tối đa 5 MB.</span>
                      </div>
                      <MemberAvatarUpload memberId={member.id} />
                    </div>

                    {/* PROFILE FORM */}
                    <form onSubmit={handleSaveProfile} className="stack-form">
                      <div className="member-form-grid">
                        <div className="form-row">
                          <label htmlFor={`fn-${member.id}`}>Họ và tên *</label>
                          <input
                            id={`fn-${member.id}`}
                            name="fullName"
                            className="field"
                            required
                            defaultValue={member.fullName}
                          />
                        </div>

                        <div className="form-row">
                          <label htmlFor={`sc-${member.id}`}>Mã sinh viên (MSSV)</label>
                          <input
                            id={`sc-${member.id}`}
                            name="studentCode"
                            className="field"
                            defaultValue={member.studentCode ?? ""}
                            placeholder="VD: 119526003"
                          />
                        </div>

                        <div className="form-row">
                          <label htmlFor={`gd-${member.id}`}>Giới tính</label>
                          <select id={`gd-${member.id}`} name="gender" className="field" defaultValue={defaultGender}>
                            <option value="Nam">Nam</option>
                            <option value="Nữ">Nữ</option>
                          </select>
                        </div>

                        <div className="form-row">
                          <label htmlFor={`bd-${member.id}`}>Ngày sinh (dd/mm/yyyy)</label>
                          <input
                            id={`bd-${member.id}`}
                            name="birthDate"
                            className="field"
                            defaultValue={member.birthDate ?? ""}
                            placeholder="VD: 15/08/2008"
                          />
                        </div>

                        <div className="form-row">
                          <label htmlFor={`em-${member.id}`}>Email công khai</label>
                          <input
                            id={`em-${member.id}`}
                            name="publicEmail"
                            type="email"
                            className="field"
                            defaultValue={member.publicEmail ?? ""}
                            placeholder="mssv@st.tvu.edu.vn"
                          />
                        </div>

                        <div className="form-row">
                          <label htmlFor={`ph-${member.id}`}>Số điện thoại công khai</label>
                          <input
                            id={`ph-${member.id}`}
                            name="publicPhone"
                            className="field"
                            defaultValue={member.publicPhone ?? ""}
                            placeholder="09xxxxxxxx"
                          />
                        </div>
                      </div>

                      <div className="form-row">
                        <label htmlFor={`rs-${member.id}`}>Trạng thái cư trú</label>
                        <input
                          id={`rs-${member.id}`}
                          name="residence"
                          className="field"
                          defaultValue={member.residence ?? ""}
                          placeholder="Nội trú KTX / Ngoại trú / Ở trọ..."
                        />
                      </div>

                      <div className="form-row">
                        <label htmlFor={`bio-${member.id}`}>Giới thiệu bản thân</label>
                        <textarea
                          id={`bio-${member.id}`}
                          name="bio"
                          className="field area"
                          rows={3}
                          style={{ minHeight: 80 }}
                          defaultValue={member.bio ?? ""}
                          placeholder="Ghi chú sở trường, định hướng học tập..."
                        />
                      </div>

                      {profileMsg && (
                        <div className={profileMsg.type === "ok" ? "success" : "error"} role="status">
                          {profileMsg.text}
                        </div>
                      )}

                      <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                          {savingProfile ? "Đang lưu..." : "Lưu thông tin hồ sơ"}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {activeTab === "scores" && (
                  <form onSubmit={handleSaveScores} className="stack-form">
                    <div className="modal-subcard">
                      <strong style={{ fontSize: "13.5px", display: "block", marginBottom: 4 }}>
                        Đánh giá chuyên cần & khen thưởng học kỳ
                      </strong>
                      <p className="meta" style={{ fontSize: "12px", margin: 0 }}>
                        Nhập điểm theo thang 0 – 10 (có thể dùng dấu chấm hoặc dấu phẩy, ví dụ: 8.5). Để trống nếu chưa đánh giá.
                      </p>
                    </div>

                    <div className="member-form-grid">
                      <div className="form-row">
                        <label htmlFor={`att-${member.id}`}>Điểm chuyên cần (0 – 10)</label>
                        <input
                          id={`att-${member.id}`}
                          name="attendanceScore"
                          className="field"
                          defaultValue={member.attendanceScore?.toString() ?? ""}
                          placeholder="VD: 9.0"
                        />
                      </div>

                      <div className="form-row">
                        <label htmlFor={`rew-${member.id}`}>Điểm khen thưởng (0 – 10)</label>
                        <input
                          id={`rew-${member.id}`}
                          name="rewardScore"
                          className="field"
                          defaultValue={member.rewardScore?.toString() ?? ""}
                          placeholder="VD: 8.5"
                        />
                      </div>
                    </div>

                    {scoresMsg && (
                      <div className={scoresMsg.type === "ok" ? "success" : "error"} role="status">
                        {scoresMsg.text}
                      </div>
                    )}

                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <button type="submit" className="btn btn-primary" disabled={savingScores}>
                        {savingScores ? "Đang lưu..." : "Lưu điểm chuyên cần & khen thưởng"}
                      </button>
                    </div>
                  </form>
                )}

                {activeTab === "positions" && (
                  <div className="stack" style={{ gap: 18 }}>
                    {/* DANH SÁCH CHỨC VỤ ĐANG ĐẢM NHẬN */}
                    <div className="modal-subcard">
                      <strong style={{ fontSize: "13.5px", display: "block", marginBottom: 10 }}>
                        Chức vụ hiện tại của {member.fullName}
                      </strong>
                      {member.positions.length === 0 ? (
                        <p className="meta" style={{ fontSize: "12.5px", margin: 0 }}>
                          Sinh viên hiện là <b>Thành viên</b>, chưa đảm nhận chức vụ Ban cán sự nào.
                        </p>
                      ) : (
                        <div className="stack" style={{ gap: 8 }}>
                          {member.positions.map((p) => (
                            <div
                              key={p.id}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 12,
                                padding: "10px 14px",
                                background: "#fff",
                                border: "1px solid var(--line)",
                                borderRadius: 10,
                              }}
                            >
                              <div>
                                <span className="badge" style={{ background: "var(--blue)", color: "#fff" }}>
                                  ★ {p.title}
                                </span>
                                {p.duties && (
                                  <div className="meta" style={{ fontSize: "12px", marginTop: 4 }}>
                                    {p.duties}
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{ color: "var(--red)", borderColor: "#f8cbd2", background: "var(--red-50)" }}
                                disabled={removingPosId === p.id}
                                onClick={() => handleRemovePosition(p.id, p.title)}
                              >
                                {removingPosId === p.id ? "Đang gỡ..." : "Gỡ chức vụ"}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* FORM GÁN CHỨC VỤ MỚI */}
                    <form onSubmit={handleAddPosition} className="stack-form">
                      <strong style={{ fontSize: "14px" }}>Gán thêm chức vụ Ban cán sự</strong>
                      <div className="member-form-grid">
                        <div className="form-row">
                          <label htmlFor={`pt-${member.id}`}>Chức vụ *</label>
                          <select id={`pt-${member.id}`} name="title" className="field" required defaultValue={positionOptions[0]?.value}>
                            {positionOptions.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-row">
                          <label htmlFor={`pe-${member.id}`}>Email liên hệ công tác</label>
                          <input
                            id={`pe-${member.id}`}
                            name="publicEmail"
                            type="email"
                            className="field"
                            defaultValue={member.publicEmail ?? ""}
                            placeholder="mssv@st.tvu.edu.vn"
                          />
                        </div>
                      </div>

                      <div className="form-row">
                        <label htmlFor={`pd-${member.id}`}>Nhiệm vụ phụ trách</label>
                        <textarea
                          id={`pd-${member.id}`}
                          name="duties"
                          className="field area"
                          rows={3}
                          style={{ minHeight: 76 }}
                          placeholder="Mô tả ngắn gọn trách nhiệm trong lớp..."
                        />
                      </div>

                      {posMsg && (
                        <div className={posMsg.type === "ok" ? "success" : "error"} role="status">
                          {posMsg.text}
                        </div>
                      )}

                      <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <button type="submit" className="btn btn-primary" disabled={savingPos}>
                          {savingPos ? "Đang gán..." : "Gán chức vụ"}
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>

              {/* FOOTER */}
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ color: "var(--red)", borderColor: "#f8cbd2", background: "var(--red-50)" }}
                  disabled={deleting}
                  onClick={handleDeleteMember}
                >
                  <Trash2 size={13} />
                  <span>{deleting ? "Đang xóa..." : "Xóa thành viên"}</span>
                </button>

                <button type="button" className="btn btn-sm" onClick={() => setOpen(false)}>
                  Đóng hộp thoại
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
