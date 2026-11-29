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

  // Payment Submission State
  const [utrNumber, setUtrNumber] = useState<string>("");
  const [screenshotBase64, setScreenshotBase64] = useState<string>("");
  const [screenshotFileName, setScreenshotFileName] = useState<string>("");
  const [submittingPayment, setSubmittingPayment] = useState<boolean>(false);
  const [paymentSuccessMsg, setPaymentSuccessMsg] = useState<string>("");
  const [copiedUpi, setCopiedUpi] = useState<boolean>(false);

  const fetchStatus = async (searchTerm: string) => {
    if (!searchTerm.trim()) return;
    setLoading(true);
    setErrorMsg("");
    setPaymentSuccessMsg("");

    try {
      const isEmail = searchTerm.includes("@");
      const url = isEmail
        ? `/api/status?email=${encodeURIComponent(searchTerm.trim())}`
        : `/api/status?id=${encodeURIComponent(searchTerm.trim().toUpperCase())}`;

      const res = await fetch(url);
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
    if (!captchaCode || captchaCode.trim().length < 5) {
      setCaptchaError("Please enter the verification code shown below.");
      return;
    }
    setCaptchaError("");
    fetchStatus(query);
  };

  const handleScreenshotChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScreenshotFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      setScreenshotBase64(reader.result as string);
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
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C97B36]/15 text-[#C97B36] border border-[#C97B36]/30 text-xs font-mono font-bold uppercase mb-2">
          Track Verification & Entry Status
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white uppercase tracking-tight">
          Scrutineering Status & Payment
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-gray-400">
          Inspect technical verification progress and complete slot payment via official UPI QR Code.
        </p>
      </div>

      {/* Lookup Bar */}
      <div className="bg-[#121724] border border-white/10 rounded-2xl p-4 sm:p-6 shadow-xl mb-8 space-y-4">
        <form onSubmit={handleSearchSubmit} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-gray-400 absolute left-4 top-3.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter Registration ID (e.g. TT-2026-001) or Registered Email Address"
                className="w-full bg-[#0b0f17] border border-white/10 rounded-xl pl-12 pr-4 py-3 text-sm text-white focus:outline-none focus:border-[#C97B36] transition"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 rounded-xl bg-[#C97B36] text-white font-bold hover:bg-[#b86d2b] transition shadow-md shadow-[#C97B36]/20 text-sm disabled:opacity-50 flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {loading ? "Checking..." : "Track Status"}
            </button>
          </div>

          <CaptchaBox
            onValueChange={(t, c) => {
              setCaptchaToken(t);
              setCaptchaCode(c);
              setCaptchaError("");
            }}
            error={captchaError}
          />
        </form>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Record View */}
      {record && (
        <div className="space-y-6">
          {/* Status Banner */}
          <div className="bg-[#121724] border border-white/10 rounded-2xl p-6 shadow-2xl relative overflow-hidden">
            {record.status === "PENDING_VERIFICATION" && (
              <div className="border-l-4 border-amber-500 pl-4 py-1">
                <span className="text-xs uppercase font-mono font-bold tracking-widest text-amber-400">
                  Step 2 of 4: Technical Scrutiny
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white mt-1 flex items-center gap-2">
                  <Clock className="w-6 h-6 text-amber-400" />
                  Scrutineering Verification in Progress
                </h2>
                <p className="text-sm text-gray-300 mt-2 max-w-2xl leading-relaxed">
                  Your entry has been submitted and is currently being inspected by Terra Tigers technical stewards. They are reviewing your Driving License, vehicle displacement, and insurance papers.
                </p>
                <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-semibold">
                  Payment will unlock immediately once approved by Stewards.
                </div>
              </div>
            )}

            {record.status === "APPROVED_PENDING_PAYMENT" && (
              <div className="border-l-4 border-emerald-500 pl-4 py-1">
                <span className="text-xs uppercase font-mono font-bold tracking-widest text-emerald-400">
                  Step 3 of 4: Scrutiny Passed
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white mt-1 flex items-center gap-2">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  Scrutiny Approved — Ready for Entry Payment!
                </h2>
                <p className="text-sm text-gray-300 mt-2 max-w-2xl leading-relaxed">
                  Your vehicle specifications and documentation have been approved. Please scan the official UPI QR code below to confirm your championship slot.
                </p>
              </div>
            )}

            {record.status === "PAYMENT_PENDING_VERIFICATION" && (
              <div className="border-l-4 border-blue-500 pl-4 py-1">
                <span className="text-xs uppercase font-mono font-bold tracking-widest text-blue-400">
                  Step 3 of 4: Payment Under Review
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white mt-1 flex items-center gap-2">
                  <Clock className="w-6 h-6 text-blue-400" />
                  Bank Credit Verification in Progress
                </h2>
                <p className="text-sm text-gray-300 mt-2 max-w-2xl leading-relaxed">
                  We received your UTR reference (<strong>{record.paymentDetails?.utrNumber}</strong>). Stewards are matching the credit. Your official competitor pass will be generated upon confirmation.
                </p>
              </div>
            )}

            {record.status === "CONFIRMED" && (
              <div className="border-l-4 border-[#C97B36] pl-4 py-1">
                <span className="text-xs uppercase font-mono font-bold tracking-widest text-[#C97B36]">
                  Step 4 of 4: Completed
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white mt-1 flex items-center gap-2">
                  <Award className="w-6 h-6 text-[#C97B36]" />
                  Official Entry Confirmed!
                </h2>
                <p className="text-sm text-gray-300 mt-2 max-w-2xl leading-relaxed">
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
              <div className="border-l-4 border-red-500 pl-4 py-1">
                <span className="text-xs uppercase font-mono font-bold tracking-widest text-red-400">
                  Scrutineering Notice
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white mt-1 flex items-center gap-2">
                  <AlertTriangle className="w-6 h-6 text-red-400" />
                  Entry Requires Attention / Rejected
                </h2>
                <p className="text-sm text-gray-300 mt-2 max-w-2xl leading-relaxed">
                  Feedback from technical stewards:
                </p>
                <div className="mt-2 p-3 bg-red-500/15 border border-red-500/30 rounded-lg text-sm text-red-200 font-semibold font-mono">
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
              <div className="bg-[#121724] border border-[#C97B36]/40 rounded-2xl p-6 sm:p-8 shadow-2xl terra-glow">
                <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-6">
                  <div>
                    <h3 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                      <CreditCard className="w-5 h-5 text-[#C97B36]" />
                      Official UPI Payment
                    </h3>
                    <p className="text-xs text-gray-400 mt-0.5 font-mono">
                      Pay via Google Pay, PhonePe, Paytm, BHIM, or any banking UPI app.
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-gray-400 block uppercase font-mono font-bold">Entry Fee</span>
                    <span className="text-2xl sm:text-3xl font-black text-[#C97B36] font-mono">
                      ₹{fee.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                  {/* Dynamic QR Code */}
                  <div className="flex flex-col items-center justify-center p-6 bg-white rounded-2xl text-center shadow-lg border border-gray-200">
                    <img
                      src={paymentData.qrDataUrl}
                      alt="UPI QR Code"
                      className="w-64 h-64 mx-auto rounded-lg"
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
                      <p className="font-mono text-base font-bold text-white tracking-wide">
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
                        <label className="block text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                          UPI UTR / 12-Digit Reference Number *
                        </label>
                        <input
                          type="text"
                          value={utrNumber}
                          onChange={(e) => setUtrNumber(e.target.value)}
                          placeholder="e.g. 423456789012"
                          className="w-full bg-[#0b0f17] border border-white/10 rounded-lg px-4 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-[#C97B36] transition"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                          Upload Screenshot (Optional)
                        </label>
                        <label className="flex items-center justify-center px-4 py-2 bg-[#0b0f17] border border-dashed border-gray-600 hover:border-[#C97B36] rounded-lg cursor-pointer text-xs text-gray-300 transition">
                          <Upload className="w-4 h-4 mr-2 text-[#C97B36]" />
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
                        <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs">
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
          <div className="bg-[#121724] border border-white/10 rounded-2xl p-6 shadow-xl space-y-6">
            <div className="flex justify-between items-center border-b border-white/10 pb-3">
              <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#C97B36]" />
                Submitted Competitor Scrutineering Data
              </h3>
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-[#0b0f17] border border-white/10 text-[#C97B36]">
                {record.id}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3 bg-[#0b0f17] rounded-lg border border-white/10">
                <span className="text-gray-400 block mb-1 font-mono uppercase text-[10px]">Driver Profile</span>
                <p className="font-semibold text-white text-sm">{record.name}</p>
                <p className="text-gray-400 mt-0.5">{record.email}</p>
                <p className="text-gray-400">{record.phone}</p>
              </div>

              <div className="p-3 bg-[#0b0f17] rounded-lg border border-white/10">
                <span className="text-gray-400 block mb-1 font-mono uppercase text-[10px]">Vehicle & Class</span>
                <p className="font-semibold text-white text-sm">{record.vehicleName}</p>
                <p className="font-mono text-[#C97B36] font-bold mt-0.5">
                  Plate: {record.vehiclePlateNumber}
                </p>
                <p className="text-gray-400">
                  {record.fuelType} • {record.displacement} • Class {record.category}
                </p>
              </div>

              <div className="p-3 bg-[#0b0f17] rounded-lg border border-white/10">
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
              <div className="flex flex-wrap gap-3">
                {record.drivingLicenseFileUrl && (
                  <a
                    href={record.drivingLicenseFileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b0f17] hover:bg-white/5 border border-white/10 text-xs text-gray-300 font-medium transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#C97B36]" />
                    Driving License ({record.drivingLicenseNumber})
                  </a>
                )}
                {record.insuranceFileUrl && (
                  <a
                    href={record.insuranceFileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b0f17] hover:bg-white/5 border border-white/10 text-xs text-gray-300 font-medium transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#C97B36]" />
                    Insurance Paper ({record.insurancePolicyNumber})
                  </a>
                )}
                {record.paymentDetails?.paymentScreenshotUrl && (
                  <a
                    href={record.paymentDetails.paymentScreenshotUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b0f17] hover:bg-white/5 border border-white/10 text-xs text-emerald-400 font-medium transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Payment Screenshot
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
