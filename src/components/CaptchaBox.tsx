"use client";

import { useEffect, useState } from "react";
import { RefreshCw, ShieldCheck, CheckCircle2 } from "lucide-react";

interface CaptchaBoxProps {
  onValueChange: (token: string, code: string) => void;
  error?: string;
  refreshTrigger?: number;
}

export default function CaptchaBox({
  onValueChange,
  error,
  refreshTrigger,
}: CaptchaBoxProps) {
  const [token, setToken] = useState<string>("");
  const [svgUrl, setSvgUrl] = useState<string>("");
  const [userCode, setUserCode] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  const fetchNewChallenge = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/captcha", { cache: "no-store" });
      const data = await res.json();
      if (data.token && data.svgDataUrl) {
        setToken(data.token);
        setSvgUrl(data.svgDataUrl);
        setUserCode("");
        onValueChange(data.token, "");
      }
    } catch (err) {
      console.error("Failed to fetch captcha challenge:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNewChallenge();
  }, [refreshTrigger]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.toUpperCase();
    setUserCode(val);
    onValueChange(token, val);
  };

  return (
    <div className="bg-[#0b0f17] border border-white/10 rounded-xl p-3.5 sm:p-4 space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono text-gray-300 font-semibold flex items-center gap-1.5 uppercase text-[11px]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#C97B36]" />
          Verification Code
        </span>
        <button
          type="button"
          onClick={fetchNewChallenge}
          disabled={loading}
          className="text-gray-400 hover:text-[#C97B36] flex items-center gap-1 text-[11px] font-mono transition disabled:opacity-50 py-1 px-1.5 rounded hover:bg-white/5"
          title="Get New Code"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>New Code</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        {/* Challenge Image */}
        <div className="relative rounded-lg overflow-hidden border border-white/10 bg-[#070a10] flex-shrink-0 flex items-center justify-center p-1 self-center sm:self-auto">
          {svgUrl ? (
            <img
              src={svgUrl}
              alt="Verification Code"
              className="w-44 h-12 object-contain select-none block"
            />
          ) : (
            <div className="w-44 h-12 flex items-center justify-center text-xs text-gray-500 font-mono">
              Loading...
            </div>
          )}
        </div>

        {/* Input Field */}
        <div className="flex-1 w-full min-w-0">
          <input
            type="text"
            maxLength={6}
            value={userCode}
            onChange={handleInputChange}
            placeholder="ENTER 5 CHARACTERS"
            className="w-full bg-[#121724] border border-white/10 rounded-lg px-3.5 py-2.5 text-base sm:text-sm text-white font-mono tracking-widest uppercase focus:outline-none focus:border-[#C97B36] transition text-center sm:text-left"
            autoComplete="off"
            spellCheck="false"
          />
        </div>
      </div>

      {error ? (
        <p className="text-[11px] text-red-400 font-medium font-mono">{error}</p>
      ) : userCode.length === 5 ? (
        <p className="text-[11px] text-emerald-400 font-mono flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5" /> Code entered
        </p>
      ) : (
        <p className="text-[10px] text-gray-500 font-mono">
          Please enter the characters shown above to verify.
        </p>
      )}
    </div>
  );
}
