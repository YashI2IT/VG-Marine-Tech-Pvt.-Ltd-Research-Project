"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ChevronRight, ArrowLeft, AlertCircle, Check } from "lucide-react";
import { login, register, classifyAuthError } from "@/services/auth";
import { PERSON_NAME_REGEX } from "@/lib/constants";

interface AuthTransitionCardProps {
  initialMode?: "signin" | "register";
}

export function AuthTransitionCard({ initialMode = "signin" }: AuthTransitionCardProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "register">(initialMode);

  // Sync mode with prop change
  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // Sync with browser back/forward buttons
  useEffect(() => {
    const handlePopState = () => {
      if (typeof window !== "undefined") {
        if (window.location.pathname === "/register") {
          setMode("register");
        } else if (window.location.pathname === "/login") {
          setMode("signin");
        }
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Login Form State
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register Form State
  const [regUsername, setRegUsername] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);

  // UI Feedback State
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Smooth switch mode and synchronize URL
  const switchMode = (newMode: "signin" | "register") => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setMode(newMode);
    if (typeof window !== "undefined") {
      window.history.pushState(null, "", newMode === "signin" ? "/login" : "/register");
    }
  };

  // Handle Login Submit
  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (!loginEmail.trim() || !loginEmail.includes("@")) {
      setErrorMessage("Please enter a valid company email address");
      return;
    }
    if (loginPassword.length < 6) {
      setErrorMessage("Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    try {
      const res = await login({
        email: loginEmail.trim().toLowerCase(),
        password: loginPassword,
        rememberMe: true,
      });
      if (res.user.role === "admin") {
        router.push("/admin");
      } else if (!res.user.onboardingCompleted) {
        router.push("/onboarding");
      } else {
        router.push("/dashboard");
      }
    } catch (err) {
      const classified = classifyAuthError(err);
      setErrorMessage(classified.message);
    } finally {
      setLoading(false);
    }
  }

  // Handle Register Submit
  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (!regUsername.trim() || !PERSON_NAME_REGEX.test(regUsername.trim())) {
      setErrorMessage("Name must start with a letter and contain only letters, spaces, periods, hyphens, or apostrophes");
      return;
    }
    if (!regEmail.trim() || !regEmail.includes("@") || !regEmail.includes(".")) {
      setErrorMessage("Please enter a valid company email address");
      return;
    }
    if (regPassword.length < 6) {
      setErrorMessage("Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    try {
      const res = await register({
        name: regUsername.trim(),
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
        role: "user",
      });
      if (res.user.role === "admin") {
        setSuccessMessage("Account created! Redirecting to admin console...");
        setTimeout(() => {
          router.push("/admin");
        }, 1000);
      } else {
        setSuccessMessage("Account created successfully! Redirecting...");
        setTimeout(() => {
          router.push("/onboarding");
        }, 1000);
      }
    } catch (err) {
      const classified = classifyAuthError(err);
      setErrorMessage(classified.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen w-full flex flex-col justify-center items-center py-8 px-4 bg-[#F2F0E8] text-[#10201A] font-sans antialiased selection:bg-[#B9E8CB] selection:text-[#10201A]">
      {/* Top Bar Link */}
      <div className="w-full max-w-[390px] sm:max-w-[410px] flex items-center justify-start mb-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C6B61] hover:text-[#10201A] transition-colors group"
        >
          <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
          <span>Back to Platform</span>
        </Link>
      </div>

      {/* Main Authentic Compact Card */}
      <div className="w-full max-w-[390px] sm:max-w-[410px] bg-white rounded-[28px] sm:rounded-[32px] shadow-[0_12px_40px_rgba(16,32,26,0.06)] border border-[#E5E2D9] flex flex-col justify-between overflow-hidden">
        {/* Card Main Body */}
        <div className="px-6 sm:px-8 pt-7 pb-6">
          {/* Logo */}
          <div className="flex items-center justify-center mb-3">
            <Link href="/" className="flex items-baseline gap-1.5 select-none group">
              <span className="text-xl font-bold tracking-tight text-[#10201A]">
                TrustSense<span className="text-[#1FA25A]">-BMS</span>
              </span>
              <span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-[#10201A]/5 text-[#5C6B61] border border-[#10201A]/10">
                ECUlytics
              </span>
            </Link>
          </div>

          {/* Heading & Subtitle */}
          <div className="text-center mb-5">
            <h1 className="text-xl sm:text-[22px] font-bold tracking-tight text-[#10201A] leading-snug">
              {mode === "signin" ? "Sign in to your account" : "Create your account"}
            </h1>
            <p className="mt-1 text-xs text-[#5C6B61] font-normal">
              {mode === "signin"
                ? "Sign in with your company credentials"
                : "Register a new company account"}
            </p>
          </div>

          {/* Error / Success Notifications */}
          {errorMessage && (
            <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
              <span className="leading-relaxed">{errorMessage}</span>
            </div>
          )}
          {successMessage && (
            <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 flex items-start gap-2">
              <Check className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
              <span className="leading-relaxed">{successMessage}</span>
            </div>
          )}

          {/* Google SSO Button */}
          <button
            type="button"
            onClick={() => {
              setErrorMessage("Google SSO is configured in production. Please enter your credentials below.");
            }}
            className="w-full py-2.5 px-3.5 bg-white border border-[#E5E2D9] hover:bg-[#F2F0E8]/60 hover:border-[#D5D2C9] rounded-xl text-xs font-semibold text-[#10201A] transition-all flex items-center justify-center gap-2.5 shadow-2xs cursor-pointer active:scale-[0.99]"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {/* Right-Aligned "or" Divider matching user reference */}
          <div className="relative my-4 flex items-center">
            <div className="grow border-t border-[#E5E2D9]" />
            <span className="shrink-0 pl-2.5 text-[11px] text-[#5C6B61] font-medium select-none">
              or
            </span>
          </div>

          {/* Dynamic Forms */}
          {mode === "signin" ? (
            /* ================= SIGN IN FORM ================= */
            <form onSubmit={handleLoginSubmit} className="space-y-3" noValidate>
              {/* Company Email */}
              <div>
                <label className="block text-xs font-semibold text-[#10201A] mb-1">
                  Company Email
                </label>
                <input
                  type="email"
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E2D9] rounded-xl text-xs sm:text-sm text-[#10201A] placeholder:text-stone-400 font-normal focus:outline-none focus:border-[#1FA25A] focus:ring-2 focus:ring-[#1FA25A]/20 transition-all duration-150"
                />
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#10201A]">
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-[11px] text-[#5C6B61] hover:text-[#1FA25A] font-medium transition-colors"
                  >
                    Forgot?
                  </Link>
                </div>
                <div className="relative flex items-center">
                  <input
                    type={showLoginPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-3.5 pr-10 py-2.5 bg-white border border-[#E5E2D9] rounded-xl text-xs sm:text-sm text-[#10201A] placeholder:text-stone-400 font-normal focus:outline-none focus:border-[#1FA25A] focus:ring-2 focus:ring-[#1FA25A]/20 transition-all duration-150"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(!showLoginPassword)}
                    className="absolute right-3 text-[#5C6B61] hover:text-[#10201A] transition-colors p-1 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="w-4 h-4 stroke-[1.75]" />
                    ) : (
                      <Eye className="w-4 h-4 stroke-[1.75]" />
                    )}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-[#1FA25A] hover:bg-[#188749] active:bg-[#13733d] text-white font-semibold text-xs sm:text-sm rounded-xl shadow-xs transition-all duration-150 flex items-center justify-center gap-1.5 cursor-pointer mt-4 active:scale-[0.99] disabled:opacity-60"
              >
                {loading ? (
                  <span className="inline-block w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-1" />
                ) : null}
                <span>{loading ? "Signing In…" : "Sign In"}</span>
                <ChevronRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            </form>
          ) : (
            /* ================= REGISTER FORM ================= */
            <form onSubmit={handleRegisterSubmit} className="space-y-3" noValidate>
              {/* Username */}
              <div>
                <label className="block text-xs font-semibold text-[#10201A] mb-1">
                  Username
                </label>
                <input
                  type="text"
                  autoComplete="username"
                  value={regUsername}
                  onChange={(e) => setRegUsername(e.target.value)}
                  placeholder="Enter your username"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E2D9] rounded-xl text-xs sm:text-sm text-[#10201A] placeholder:text-stone-400 font-normal focus:outline-none focus:border-[#1FA25A] focus:ring-2 focus:ring-[#1FA25A]/20 transition-all duration-150"
                />
              </div>

              {/* Company Email */}
              <div>
                <label className="block text-xs font-semibold text-[#10201A] mb-1">
                  Company Email
                </label>
                <input
                  type="email"
                  autoComplete="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="Enter your company email"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E2D9] rounded-xl text-xs sm:text-sm text-[#10201A] placeholder:text-stone-400 font-normal focus:outline-none focus:border-[#1FA25A] focus:ring-2 focus:ring-[#1FA25A]/20 transition-all duration-150"
                />
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-semibold text-[#10201A] mb-1">
                  Password
                </label>
                <div className="relative flex items-center">
                  <input
                    type={showRegPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-3.5 pr-10 py-2.5 bg-white border border-[#E5E2D9] rounded-xl text-xs sm:text-sm text-[#10201A] placeholder:text-stone-400 font-normal focus:outline-none focus:border-[#1FA25A] focus:ring-2 focus:ring-[#1FA25A]/20 transition-all duration-150"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword(!showRegPassword)}
                    className="absolute right-3 text-[#5C6B61] hover:text-[#10201A] transition-colors p-1 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showRegPassword ? (
                      <EyeOff className="w-4 h-4 stroke-[1.75]" />
                    ) : (
                      <Eye className="w-4 h-4 stroke-[1.75]" />
                    )}
                  </button>
                </div>
              </div>

              {/* Register Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-[#1FA25A] hover:bg-[#188749] active:bg-[#13733d] text-white font-semibold text-xs sm:text-sm rounded-xl shadow-xs transition-all duration-150 flex items-center justify-center gap-1.5 cursor-pointer mt-4 active:scale-[0.99] disabled:opacity-60"
              >
                {loading ? (
                  <span className="inline-block w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-1" />
                ) : null}
                <span>{loading ? "Registering…" : "Register"}</span>
                <ChevronRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            </form>
          )}
        </div>

        {/* Card Footer Switcher */}
        <div className="w-full bg-[#FAF8F4] border-t border-[#E5E2D9] py-3.5 px-6 text-center text-xs text-[#5C6B61]">
          {mode === "signin" ? (
            <span>
              Don&apos;t have an account?{" "}
              <button
                type="button"
                onClick={() => switchMode("register")}
                className="font-bold text-[#1FA25A] hover:underline transition-all cursor-pointer ml-1"
              >
                Register Here
              </button>
            </span>
          ) : (
            <span>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className="font-bold text-[#1FA25A] hover:underline transition-all cursor-pointer ml-1"
              >
                Sign In
              </button>
            </span>
          )}
        </div>
      </div>

      {/* Bottom Secured Badge */}
      <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-[#5C6B61] select-none">
        <span>Secured by</span>
        <span className="inline-flex items-center gap-1.5 font-bold text-[#10201A]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#1FA25A] inline-block animate-pulse" />
          <span>ECUlytics · TrustSense-BMS</span>
        </span>
      </div>
    </div>
  );
}
