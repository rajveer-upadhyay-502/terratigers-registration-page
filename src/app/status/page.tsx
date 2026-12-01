"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Copy,
  ExternalLink,
  Upload,
  ArrowRight,
  CreditCard,
  Check,
  FileText,
  AlertTriangle,
  Award,
} from "lucide-react";
import { RegistrationRecord } from "@/types";
import CaptchaBox from "@/components/CaptchaBox";

function StatusContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [query, setQuery] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [record, setRecord] = useState<RegistrationRecord | null>(null);
  const [paymentData, setPaymentData] = useState<any>(null);
  const [fee, setFee] = useState<number>(0);

  // Captcha State
  const [captchaToken, setCaptchaToken] = useState<string>("");
  const [captchaCode, setCaptchaCode] = useState<string>("");
  const [captchaError, setCaptchaError] = useState<string>("");
  const [captchaRefresh, setCaptchaRefresh] = useState<number>(0);

  // Payment Submission State
  const [utrNumber, setUtrNumber] = useState<string>("");
  const [screenshotBase64, setScreenshotBase64] = useState<string>("");
  const [screenshotFileName, setScreenshotFileName] = useState<string>("");
  const [submittingPayment, setSubmittingPayment] = useState<boolean>(false);
  const [paymentSuccessMsg, setPaymentSuccessMsg] = useState<string>("");
  const [copiedUpi, setCopiedUpi] = useState<boolean>(false);

  const fetchStatus = async (searchTerm: string, verifyChallenge = false) => {
    if (!searchTerm.trim()) return;
    setLoading(true);
    setErrorMsg("");
    setPaymentSuccessMsg("");

    try {
      const isEmail = searchTerm.includes("@");
      const base = isEmail
        ? `/api/status?email=${encodeURIComponent(searchTerm.trim())}`
        : `/api/status?id=${encodeURIComponent(searchTerm.trim().toUpperCase())}`;
      const url = verifyChallenge ? `${base}&verify=1` : base;

      const headers: Record<string, string> = {};
      if (verifyChallenge) {
        headers["x-captcha-token"] = captchaToken;
        headers["x-captcha-code"] = captchaCode;
      }

      const res = await fetch(url, { headers });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "No registration found with those details.");
      }

      setRecord(data.registration);
      setFee(data.fee);
      setPaymentData(data.paymentData);
    } catch (err: any) {
      setRecord(null);
      setErrorMsg(err.message || "Failed to find registration.");
    } finally {
      if (verifyChallenge) {
        setCaptchaRefresh((prev) => prev + 1);
      }
      setLoading(false);
    }
  };

  useEffect(() => {
    const idParam = searchParams.get("id");
    const emailParam = searchParams.get("email");
    if (idParam) {
      setQuery(idParam);
      fetchStatus(idParam);
    } else if (emailParam) {
      setQuery(emailParam);
      fetchStatus(emailParam);
    }
  }, [searchParams]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      setErrorMsg("Please enter a Registration ID or Email Address.");
      return;
    }
    if (!captchaCode || captchaCode.trim().length < 5) {
      setCaptchaError("Please enter the verification code shown below.");
      return;
    }
    setCaptchaError("");
    fetchStatus(query, true);
  };

  const handleScreenshotChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert("Screenshot exceeds 10MB limit.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      if (!file.type.startsWith("image/") || file.size <= 350 * 1024) {
        setScreenshotFileName(file.name);
        setScreenshotBase64(result);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 1200;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setScreenshotFileName(file.name.replace(/\.[^.]+$/, ".jpg"));
          setScreenshotBase64(canvas.toDataURL("image/jpeg", 0.8));
        } else {
          setScreenshotFileName(file.name);
          setScreenshotBase64(result);
        }
      };
      img.onerror = () => {
        setScreenshotFileName(file.name);
        setScreenshotBase64(result);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record) return;

    if (!utrNumber || utrNumber.trim().length < 6) {
      setErrorMsg("Please enter a valid 12-digit UTR or Transaction Reference number.");
      return;
    }

    setSubmittingPayment(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/payment/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: record.id,
          utrNumber: utrNumber.trim(),
          amount: fee,
          screenshotBase64,
          screenshotFileName,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Payment submission failed.");
      }

      setPaymentSuccessMsg("Payment details submitted successfully! Stewards will verify bank credit and confirm your entry.");
      setUtrNumber("");
      setScreenshotBase64("");
      setScreenshotFileName("");
      await fetchStatus(record.id);
    } catch (err: any) {
      setErrorMsg(err.message || "Payment submission failed.");
    } finally {
      setSubmittingPayment(false);
    }
  };

  const copyUpiId = () => {
    if (!paymentData?.upiId) return;
    navigator.clipboard.writeText(paymentData.upiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2500);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 sm:py-10 md:py-12">
      {/* Header */}
      <div className="text-center mb-6 sm:mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C97B36]/15 text-[#C97B36] border border-[#C97B36]/30 text-[10px] sm:text-xs font-mono font-bold uppercase mb-2">
          Track Verification & Entry Status
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-white uppercase tracking-tight leading-tight">
          Scrutineering Status & Payment
        </h1>
        <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm text-gray-400 max-w-xl mx-auto">
          Inspect technical verification progress and complete slot payment via official UPI QR Code.
        </p>
      </div>

      {/* Lookup Bar */}
      <div className="bg-[#121724] border border-white/10 rounded-2xl p-4 sm:p-6 shadow-xl mb-6 sm:mb-8 space-y-4">
        <form onSubmit={handleSearchSubmit} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-5 h-5 text-gray-400 absolute left-4 top-3.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Registration ID (e.g. TT-2026-001) or Email"
                className="w-full bg-[#0b0f17] border border-white/10 rounded-xl pl-12 pr-4 py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#C97B36] text-white font-bold hover:bg-[#b86d2b] transition shadow-md shadow-[#C97B36]/20 text-sm disabled:opacity-50 flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {loading ? "Checking..." : "Track Status"}
            </button>
          </div>

          <CaptchaBox
            refreshTrigger={captchaRefresh}
            onValueChange={(t, c) => {
              setCaptchaToken(t);
              setCaptchaCode(c);
              setCaptchaError("");
            }}
            error={captchaError}
          />
        </form>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Record View */}
      {record && (
        <div className="space-y-6">
          {/* Status Banner */}
          <div className="bg-[#121724] border border-white/10 rounded-2xl p-4 sm:p-6 shadow-2xl relative overflow-hidden">
            {record.status === "PENDING_VERIFICATION" && (
              <div className="border-l-4 border-amber-500 pl-3 sm:pl-4 py-1">
                <span className="text-[10px] sm:text-xs uppercase font-mono font-bold tracking-widest text-amber-400">
                  Step 2 of 4: Technical Scrutiny
                </span>
                <h2 className="text-lg sm:text-2xl font-black text-white mt-1 flex items-center gap-2">
                  <Clock className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400 flex-shrink-0" />
                  Scrutineering Verification in Progress
                </h2>
                <p className="text-xs sm:text-sm text-gray-300 mt-2 max-w-2xl leading-relaxed">
                  Your entry has been submitted and is currently being inspected by Terra Tigers technical stewards. They are reviewing your Driving License, vehicle displacement, and insurance papers.
                </p>
                <div className="mt-3 sm:mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-semibold">
                  Payment will unlock immediately once approved by Stewards.
                </div>
              </div>
            )}

            {record.status === "APPROVED_PENDING_PAYMENT" && (
              <div className="border-l-4 border-emerald-500 pl-3 sm:pl-4 py-1">
                <span className="text-[10px] sm:text-xs uppercase font-mono font-bold tracking-widest text-emerald-400">
                  Step 3 of 4: Scrutiny Passed
                </span>
                <h2 className="text-lg sm:text-2xl font-black text-white mt-1 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400 flex-shrink-0" />
                  Scrutiny Approved — Ready for Entry Payment!
                </h2>
                <p className="text-xs sm:text-sm text-gray-300 mt-2 max-w-2xl leading-relaxed">
                  Your vehicle specifications and documentation have been approved. Please scan the official UPI QR code below to confirm your championship slot.
                </p>
              </div>
            )}

            {record.status === "PAYMENT_PENDING_VERIFICATION" && (
              <div className="border-l-4 border-blue-500 pl-3 sm:pl-4 py-1">
                <span className="text-[10px] sm:text-xs uppercase font-mono font-bold tracking-widest text-blue-400">
                  Step 3 of 4: Payment Under Review
                </span>
                <h2 className="text-lg sm:text-2xl font-black text-white mt-1 flex items-center gap-2">
                  <Clock className="w-5 h-5 sm:w-6 sm:h-6 text-blue-400 flex-shrink-0" />
                  Bank Credit Verification in Progress
                </h2>
                <p className="text-xs sm:text-sm text-gray-300 mt-2 max-w-2xl leading-relaxed">
                  We received your UTR reference (<strong>{record.paymentDetails?.utrNumber}</strong>). Stewards are matching the credit. Your official competitor pass will be generated upon confirmation.
                </p>
              </div>
            )}

            {record.status === "CONFIRMED" && (
              <div className="border-l-4 border-[#C97B36] pl-3 sm:pl-4 py-1">
                <span className="text-[10px] sm:text-xs uppercase font-mono font-bold tracking-widest text-[#C97B36]">
                  Step 4 of 4: Completed
                </span>
                <h2 className="text-lg sm:text-2xl font-black text-white mt-1 flex items-center gap-2">
                  <Award className="w-5 h-5 sm:w-6 sm:h-6 text-[#C97B36] flex-shrink-0" />
                  Official Entry Confirmed!
                </h2>
                <p className="text-xs sm:text-sm text-gray-300 mt-2 max-w-2xl leading-relaxed">
                  Your championship entry is confirmed! You can now view and print your official Digital Competitor Pass.
                </p>
                <div className="mt-4">
                  <Link
                    href={`/pass/${record.id}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C97B36] text-white font-bold text-sm hover:bg-[#b86d2b] shadow-lg shadow-[#C97B36]/20 transition"
                  >
                    View Official Competitor Pass <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            )}

            {record.status === "REJECTED" && (
              <div className="border-l-4 border-red-500 pl-3 sm:pl-4 py-1">
                <span className="text-[10px] sm:text-xs uppercase font-mono font-bold tracking-widest text-red-400">
                  Scrutineering Notice
                </span>
                <h2 className="text-lg sm:text-2xl font-black text-white mt-1 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6 text-red-400 flex-shrink-0" />
                  Entry Requires Attention / Rejected
                </h2>
                <p className="text-xs sm:text-sm text-gray-300 mt-2 max-w-2xl leading-relaxed">
                  Feedback from technical stewards:
                </p>
                <div className="mt-2 p-3 bg-red-500/15 border border-red-500/30 rounded-lg text-xs sm:text-sm text-red-200 font-semibold font-mono">
                  {record.rejectionReason || "Documents could not be verified."}
                </div>
                <p className="text-xs text-gray-400 mt-3">
                  Please contact Terra Tigers officials or submit a corrected entry.
                </p>
              </div>
            )}
          </div>

          {/* UPI PAYMENT BOX */}
          {(record.status === "APPROVED_PENDING_PAYMENT" ||
            record.status === "PAYMENT_PENDING_VERIFICATION") &&
            paymentData && (
              <div className="bg-[#121724] border border-[#C97B36]/40 rounded-2xl p-4 sm:p-8 shadow-2xl terra-glow">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/10 pb-4 mb-6 gap-2">
                  <div>
                    <h3 className="text-base sm:text-xl font-black text-white flex items-center gap-2">
                      <CreditCard className="w-5 h-5 text-[#C97B36] flex-shrink-0" />
                      Official UPI Payment
                    </h3>
                    <p className="text-[11px] sm:text-xs text-gray-400 mt-0.5 font-mono">
                      Pay via Google Pay, PhonePe, Paytm, BHIM, or any UPI app.
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <span className="text-[10px] sm:text-[11px] text-gray-400 block uppercase font-mono font-bold">
                      Entry Fee
                    </span>
                    <span className="text-2xl sm:text-3xl font-black text-[#C97B36] font-mono">
                      ₹{fee.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-center">
                  {/* Dynamic QR Code */}
                  <div className="flex flex-col items-center justify-center p-4 sm:p-6 bg-white rounded-2xl text-center shadow-lg border border-gray-200 max-w-sm mx-auto w-full">
                    <img
                      src={paymentData.qrDataUrl}
                      alt="UPI QR Code"
                      className="w-48 sm:w-56 md:w-64 max-w-full h-auto aspect-square mx-auto rounded-lg"
                    />
                    <p className="text-[11px] font-bold text-gray-800 mt-3 tracking-wider uppercase font-mono">
                      Scan to Pay ₹{fee.toLocaleString()}
                    </p>
                    <p className="text-[10px] text-gray-500 font-mono mt-0.5">
                      Ref: {record.id} • {record.category}
                    </p>
                  </div>

                  {/* UPI Details & Form */}
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-[#0b0f17] border border-white/10 space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-gray-400 font-medium">Payee UPI ID:</span>
                        <button
                          type="button"
                          onClick={copyUpiId}
                          className="flex items-center gap-1 text-[#C97B36] hover:underline text-xs font-bold font-mono"
                        >
                          {copiedUpi ? (
                            <>
                              <Check className="w-3.5 h-3.5" /> Copied!
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" /> Copy ID
                            </>
                          )}
                        </button>
                      </div>
                      <p className="font-mono text-sm sm:text-base font-bold text-white tracking-wide break-all">
                        {paymentData.upiId}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        Payee: <strong>{paymentData.payeeName}</strong>
                      </p>
                    </div>

                    {/* Direct UPI Intent Link for mobile */}
                    <a
                      href={paymentData.upiUri}
                      className="w-full py-3 rounded-xl bg-[#C97B36] hover:bg-[#b86d2b] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg transition sm:hidden"
                    >
                      <CreditCard className="w-4 h-4" /> Tap to Open Installed UPI App
                    </a>

                    {/* UTR Form */}
                    <form onSubmit={handlePaymentSubmit} className="space-y-3 pt-2">
                      <div>
                        <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                          UPI UTR / 12-Digit Reference Number *
                        </label>
                        <input
                          type="text"
                          value={utrNumber}
                          onChange={(e) => setUtrNumber(e.target.value)}
                          placeholder="e.g. 423456789012"
                          className="w-full min-w-0 bg-[#0b0f17] border border-white/10 rounded-xl px-4 py-2.5 sm:py-3 text-base sm:text-sm font-mono text-white focus:outline-none focus:border-[#C97B36] transition"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                          Upload Screenshot (Optional)
                        </label>
                        <label className="flex items-center justify-center px-4 py-2.5 bg-[#0b0f17] border border-dashed border-gray-600 hover:border-[#C97B36] rounded-xl cursor-pointer text-xs text-gray-300 transition overflow-hidden">
                          <Upload className="w-4 h-4 mr-2 text-[#C97B36] flex-shrink-0" />
                          <span className="truncate">
                            {screenshotFileName || "Choose receipt screenshot"}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleScreenshotChange}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {paymentSuccessMsg && (
                        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs">
                          {paymentSuccessMsg}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={submittingPayment}
                        className="w-full py-3 rounded-xl bg-[#C97B36] text-white font-extrabold hover:bg-[#b86d2b] transition shadow-lg shadow-[#C97B36]/20 text-sm disabled:opacity-50"
                      >
                        {submittingPayment ? "Submitting Payment..." : "Submit Payment for Verification"}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            )}

          {/* Scrutineering Details Card */}
          <div className="bg-[#121724] border border-white/10 rounded-2xl p-4 sm:p-6 shadow-xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/10 pb-3 gap-2">
              <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-[#C97B36] flex-shrink-0" />
                Submitted Competitor Scrutineering Data
              </h3>
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-[#0b0f17] border border-white/10 text-[#C97B36] self-start sm:self-auto">
                {record.id}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 text-xs">
              <div className="p-3.5 bg-[#0b0f17] rounded-xl border border-white/10">
                <span className="text-gray-400 block mb-1 font-mono uppercase text-[10px]">Driver Profile</span>
                <p className="font-semibold text-white text-sm">{record.name}</p>
                <p className="text-gray-400 mt-0.5 truncate">{record.email}</p>
                <p className="text-gray-400">{record.phone}</p>
              </div>

              <div className="p-3.5 bg-[#0b0f17] rounded-xl border border-white/10">
                <span className="text-gray-400 block mb-1 font-mono uppercase text-[10px]">Vehicle & Class</span>
                <p className="font-semibold text-white text-sm">{record.vehicleName}</p>
                <p className="font-mono text-[#C97B36] font-bold mt-0.5">
                  Plate: {record.vehiclePlateNumber}
                </p>
                <p className="text-gray-400">
                  {record.fuelType} • {record.displacement} • Class {record.category}
                </p>
              </div>

              <div className="p-3.5 bg-[#0b0f17] rounded-xl border border-white/10 sm:col-span-2 lg:col-span-1">
                <span className="text-gray-400 block mb-1 font-mono uppercase text-[10px]">Medical Readiness</span>
                <p className="text-white">
                  Blood Group: <strong className="text-red-400 font-bold">{record.bloodGroup}</strong>
                </p>
                <p className="text-gray-400 mt-0.5">
                  Emergency: {record.emergencyContactName} ({record.emergencyContactRelation})
                </p>
                <p className="text-[#C97B36] font-mono">{record.emergencyContactNumber}</p>
              </div>
            </div>

            {/* Document Links */}
            <div className="border-t border-white/10 pt-4">
              <span className="text-xs font-semibold text-gray-400 block mb-2 uppercase font-mono">
                Submitted Scrutineering Documents
              </span>
              <div className="flex flex-wrap gap-2.5">
                {record.drivingLicenseFileUrl && (
                  <a
                    href={record.drivingLicenseFileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b0f17] hover:bg-white/5 border border-white/10 text-xs text-gray-300 font-medium transition truncate max-w-full"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#C97B36] flex-shrink-0" />
                    <span className="truncate">Driving License ({record.drivingLicenseNumber})</span>
                  </a>
                )}
                {record.insuranceFileUrl && (
                  <a
                    href={record.insuranceFileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b0f17] hover:bg-white/5 border border-white/10 text-xs text-gray-300 font-medium transition truncate max-w-full"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#C97B36] flex-shrink-0" />
                    <span className="truncate">Insurance Paper ({record.insurancePolicyNumber})</span>
                  </a>
                )}
                {record.paymentDetails?.paymentScreenshotUrl && (
                  <a
                    href={record.paymentDetails.paymentScreenshotUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b0f17] hover:bg-white/5 border border-white/10 text-xs text-emerald-400 font-medium transition truncate max-w-full"
                  >
                    <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Payment Screenshot</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StatusPage() {
  return (
    <Suspense
      fallback={
        <div className="text-center py-20 text-gray-400 font-mono text-xs">
          Loading registration status...
        </div>
      }
    >
      <StatusContent />
    </Suspense>
  );
}
