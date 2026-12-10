"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, AlertCircle, Check } from "lucide-react";
import { classifyAuthError, requestPasswordReset } from "@/services/auth";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.includes("@")) {
      setFieldError("Please enter a valid company email");
      return;
    }
    setFieldError(undefined);
    setLoading(true);
    setError(null);
    try {
      await requestPasswordReset(email);
      setSuccess(true);
    } catch (err) {
      setError(classifyAuthError(err).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen w-full flex flex-col justify-center items-center py-8 px-4 bg-[#F2F0E8] text-[#10201A] font-sans antialiased selection:bg-[#B9E8CB] selection:text-[#10201A]">
      {/* Top Bar Link */}
      <div className="w-full max-w-[390px] sm:max-w-[410px] flex items-center justify-start mb-3">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C6B61] hover:text-[#10201A] transition-colors group"
        >
          <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
          <span>Back to Sign In</span>
        </Link>
      </div>

      {/* Main Compact Card */}
      <div className="w-full max-w-[390px] sm:max-w-[410px] bg-white rounded-[28px] sm:rounded-[32px] shadow-[0_12px_40px_rgba(16,32,26,0.06)] border border-[#E5E2D9] flex flex-col justify-between overflow-hidden">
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
              Reset your password
            </h1>
            <p className="mt-1 text-xs text-[#5C6B61] font-normal">
              Enter your email to receive recovery instructions
            </p>
          </div>

          {success ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3.5 text-xs text-emerald-800 flex items-start gap-2.5">
              <Check className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
              <span className="leading-relaxed">
                If an account exists for that email, a recovery link has been queued.
              </span>
            </div>
          ) : (
            <form className="space-y-3" onSubmit={onSubmit} noValidate>
              {error ? (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 flex items-start gap-2" role="alert">
                  <AlertCircle className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
                  <span className="leading-relaxed">{error}</span>
                </div>
              ) : null}

              <div>
                <label className="block text-xs font-semibold text-[#10201A] mb-1">
                  Company Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E2D9] rounded-xl text-xs sm:text-sm text-[#10201A] placeholder:text-stone-400 font-normal focus:outline-none focus:border-[#1FA25A] focus:ring-2 focus:ring-[#1FA25A]/20 transition-all duration-150"
                />
                {fieldError ? (
                  <p className="mt-1 text-[11px] text-rose-600">{fieldError}</p>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-[#1FA25A] hover:bg-[#188749] active:bg-[#13733d] text-white font-semibold text-xs sm:text-sm rounded-xl shadow-xs transition-all duration-150 flex items-center justify-center gap-1.5 cursor-pointer mt-4 active:scale-[0.99] disabled:opacity-60"
              >
                {loading ? (
                  <span className="inline-block w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-1" />
                ) : null}
                <span>{loading ? "Sending link…" : "Send Reset Link"}</span>
              </button>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="w-full bg-[#FAF8F4] border-t border-[#E5E2D9] py-3.5 px-6 text-center text-xs text-[#5C6B61]">
          Remembered your password?{" "}
          <Link href="/login" className="font-bold text-[#1FA25A] hover:underline transition-all ml-1">
            Sign In
          </Link>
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
