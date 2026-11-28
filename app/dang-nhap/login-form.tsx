"use client";

import { useActionState, useEffect, useState } from "react";
import { LogIn, UserPlus } from "lucide-react";
import { login, register } from "./actions";

export function LoginForm() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loginState, loginAction, loginPending] = useActionState(login, null);
  const [regState, regAction, regPending] = useActionState(register, null);
  const [next, setNext] = useState("/");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNext(params.get("next") ?? "/");
    if (params.get("mode") === "register") setMode("register");
  }, []);

  return (
    <div className="login-form">
      <div className="eyebrow">CỔNG THÔNG TIN LỚP DA26TTNT</div>

      {/* CHUYỂN ĐỔI ĐĂNG NHẬP / TẠO TÀI KHOẢN */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 6,
          padding: 5,
          background: "#f3f6fb",
          borderRadius: 12,
          border: "1px solid var(--line)",
          marginBottom: 4,
        }}
      >
        <button
          type="button"
          onClick={() => setMode("login")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 7,
            padding: "9px 12px",
            borderRadius: 9,
            border: 0,
            fontWeight: 700,
            fontSize: "13px",
            background: mode === "login" ? "var(--blue)" : "transparent",
            color: mode === "login" ? "#fff" : "var(--ink-2)",
            boxShadow: mode === "login" ? "0 2px 8px rgba(11, 87, 208, 0.22)" : "none",
            transition: "all 0.15s",
          }}
        >
          <LogIn size={15} />
          <span>Đăng nhập</span>
        </button>

        <button
          type="button"
          onClick={() => setMode("register")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 7,
            padding: "9px 12px",
            borderRadius: 9,
            border: 0,
            fontWeight: 700,
            fontSize: "13px",
            background: mode === "register" ? "var(--blue)" : "transparent",
            color: mode === "register" ? "#fff" : "var(--ink-2)",
            boxShadow: mode === "register" ? "0 2px 8px rgba(11, 87, 208, 0.22)" : "none",
            transition: "all 0.15s",
          }}
        >
          <UserPlus size={15} />
          <span>Tạo tài khoản</span>
        </button>
      </div>

      {mode === "login" ? (
        <form action={loginAction} style={{ display: "grid", gap: 12 }}>
          <input type="hidden" name="next" value={next} />
          <div>
            <h2>Chào mừng trở lại</h2>
            <p style={{ color: "var(--muted)", marginTop: 4 }}>
              Đăng nhập để xem thông tin nội bộ của tập thể lớp DA26TTNT.
            </p>
          </div>

          {loginState?.error && (
            <div className="error" role="alert">
              {loginState.error}
            </div>
          )}

          <div className="form-row">
            <label htmlFor="email">Email đăng nhập</label>
            <input
              className="field"
              id="email"
              name="email"
              type="email"
              placeholder="mssv@st.tvu.edu.vn"
              autoComplete="email"
              required
            />
          </div>

          <div className="form-row">
            <label htmlFor="password">Mật khẩu</label>
            <input
              className="field"
              id="password"
              name="password"
              type="password"
              placeholder="Nhập mật khẩu..."
              autoComplete="current-password"
              minLength={8}
              required
            />
          </div>

          <button className="btn btn-primary" disabled={loginPending}>
            {loginPending ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>

          <p style={{ textAlign: "center", fontSize: "12.5px", color: "var(--muted)", marginTop: 4 }}>
            Chưa có tài khoản?{" "}
            <button
              type="button"
              onClick={() => setMode("register")}
              style={{ border: 0, background: "none", color: "var(--blue)", fontWeight: 700, padding: 0 }}
            >
              Tạo tài khoản ngay
            </button>
          </p>
        </form>
      ) : (
        <form action={regAction} style={{ display: "grid", gap: 11 }}>
          <input type="hidden" name="next" value={next} />
          <div>
            <h2>Tạo tài khoản mới</h2>
            <p style={{ color: "var(--muted)", marginTop: 4, fontSize: "13px" }}>
              Nhập MSSV hoặc email trường để tự động liên kết với hồ sơ thành viên trong lớp.
            </p>
          </div>

          {regState?.error && (
            <div className="error" role="alert">
              {regState.error}
            </div>
          )}

          <div className="member-form-grid" style={{ gap: 10 }}>
            <div className="form-row">
              <label htmlFor="reg-name">Họ và tên *</label>
              <input
                className="field"
                id="reg-name"
                name="displayName"
                type="text"
                placeholder="VD: Nguyễn Văn A"
                autoComplete="name"
                required
              />
            </div>

            <div className="form-row">
              <label htmlFor="reg-code">Mã số SV (nếu có)</label>
              <input
                className="field"
                id="reg-code"
                name="studentCode"
                type="text"
                placeholder="VD: 119526004"
              />
            </div>
          </div>

          <div className="form-row">
            <label htmlFor="reg-email">Email đăng nhập *</label>
            <input
              className="field"
              id="reg-email"
              name="email"
              type="email"
              placeholder="119526xxx@st.tvu.edu.vn"
              autoComplete="email"
              required
            />
          </div>

          <div className="member-form-grid" style={{ gap: 10 }}>
            <div className="form-row">
              <label htmlFor="reg-pass">Mật khẩu * (≥ 8 ký tự)</label>
              <input
                className="field"
                id="reg-pass"
                name="password"
                type="password"
                placeholder="Tối thiểu 8 ký tự"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </div>

            <div className="form-row">
              <label htmlFor="reg-confirm">Nhập lại mật khẩu *</label>
              <input
                className="field"
                id="reg-confirm"
                name="confirmPassword"
                type="password"
                placeholder="Nhập lại mật khẩu"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </div>
          </div>

          <button className="btn btn-primary" disabled={regPending}>
            {regPending ? "Đang tạo tài khoản..." : "Đăng ký & Vào cổng lớp"}
          </button>

          <p style={{ textAlign: "center", fontSize: "12.5px", color: "var(--muted)", marginTop: 4 }}>
            Đã có tài khoản?{" "}
            <button
              type="button"
              onClick={() => setMode("login")}
              style={{ border: 0, background: "none", color: "var(--blue)", fontWeight: 700, padding: 0 }}
            >
              Quay lại đăng nhập
            </button>
          </p>
        </form>
      )}
    </div>
  );
}
