"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Car,
  FileCheck,
  ShieldCheck,
  CheckCircle,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Upload,
  Mail,
  Phone,
  Clock,
  Sparkles,
} from "lucide-react";
import {
  RallyCategory,
  RegistrationFormData,
} from "@/types";
import { APP_CONFIG } from "@/lib/config";
import CaptchaBox from "@/components/CaptchaBox";

export default function RegistrationPage() {
  const router = useRouter();
  const [step, setStep] = useState<number>(1);
  const [checkingStep, setCheckingStep] = useState<boolean>(false);
  const [existingEmailId, setExistingEmailId] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitSuccess, setSubmitSuccess] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");

  // Verification State
  const [captchaToken, setCaptchaToken] = useState<string>("");
  const [captchaCode, setCaptchaCode] = useState<string>("");
  const [captchaError, setCaptchaError] = useState<string>("");
  const [captchaRefresh, setCaptchaRefresh] = useState<number>(0);

  // OTP State
  const [otpSent, setOtpSent] = useState<boolean>(false);
  const [enteredOtp, setEnteredOtp] = useState<string>("");
  const [isOtpVerified, setIsOtpVerified] = useState<boolean>(false);
  const [otpVerifiedToken, setOtpVerifiedToken] = useState<string>("");
  const [otpLoading, setOtpLoading] = useState<boolean>(false);
  const [otpMsg, setOtpMsg] = useState<string>("");
  const [devOtpCode, setDevOtpCode] = useState<string>("");

  // Form State
  const [formData, setFormData] = useState<RegistrationFormData>({
    name: "",
    email: "",
    phone: "",
    age: "",
    sex: "Male",
    dob: "",
    bloodGroup: "O+",
    medicalIssues: "",
    medication: "",
    emergencyContactName: "",
    emergencyContactRelation: "",
    emergencyContactNumber: "",

    vehicleName: "",
    vehiclePlateNumber: "",
    fuelType: "Diesel",
    displacement: "",
    category: "R1",

    drivingLicenseNumber: "",
    drivingLicenseFileBase64: "",
    drivingLicenseFileName: "",

    insurancePolicyNumber: "",
    insuranceExpiryDate: "",
    insuranceFileBase64: "",
    insuranceFileName: "",
  });

  const stepsList = [
    { num: 1, label: "Driver & Medical", shortLabel: "Driver", icon: User },
    { num: 2, label: "Vehicle & Class", shortLabel: "Vehicle", icon: Car },
    { num: 3, label: "Documents", shortLabel: "Docs", icon: FileCheck },
    { num: 4, label: "OTP & Submit", shortLabel: "Submit", icon: ShieldCheck },
  ];

  const resetOtpState = () => {
    setOtpSent(false);
    setEnteredOtp("");
    setIsOtpVerified(false);
    setOtpVerifiedToken("");
    setOtpMsg("");
    setDevOtpCode("");
    setCaptchaCode("");
    setCaptchaError("");
    setCaptchaRefresh((prev) => prev + 1);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name === "email") {
      setExistingEmailId("");
      setErrorMsg("");
      resetOtpState();
    }
  };

  const compressImageIfNeeded = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.onload = () => {
        const result = reader.result as string;
        if (!file.type.startsWith("image/") || file.size <= 350 * 1024) {
          resolve(result);
          return;
        }
        const img = new Image();
        img.onload = () => {
          const maxDim = 1400;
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
          if (!ctx) {
            resolve(result);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.8));
        };
        img.onerror = () => resolve(result);
        img.src = result;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "dl" | "insurance"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/") && file.size > 1.5 * 1024 * 1024) {
      alert("PDF size exceeds 1.5MB limit. Please upload a smaller PDF or a clear photo.");
      return;
    }

    if (file.size > 12 * 1024 * 1024) {
      alert("File size exceeds 12MB limit. Please upload a smaller image or PDF.");
      return;
    }

    try {
      const base64 = await compressImageIfNeeded(file);
      const outName =
        file.type.startsWith("image/") && file.size > 350 * 1024
          ? file.name.replace(/\.[^.]+$/, ".jpg")
          : file.name;

      if (type === "dl") {
        setFormData((prev) => ({
          ...prev,
          drivingLicenseFileBase64: base64,
          drivingLicenseFileName: outName,
        }));
      } else {
        setFormData((prev) => ({
          ...prev,
          insuranceFileBase64: base64,
          insuranceFileName: outName,
        }));
      }
    } catch {
      alert("Could not read selected file. Please try another file.");
    }
  };

  const handleSendOtp = async () => {
    if (!formData.email || !formData.email.includes("@")) {
      setOtpMsg("Please enter a valid email address first.");
      return;
    }
    if (!captchaCode || captchaCode.trim().length < 5) {
      setCaptchaError("Please enter the verification code shown below.");
      return;
    }
    setCaptchaError("");
    setOtpLoading(true);
    setOtpMsg("");
    try {
      const res = await fetch("/api/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.email,
          captchaToken,
          captchaCode,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setOtpSent(true);
        setOtpMsg(data.message || "OTP sent to your email!");
        if (data.devOtp) {
          setDevOtpCode(data.devOtp);
        }
      } else {
        setOtpMsg(data.error || "Failed to send OTP.");
        if (data.existingId) {
          setExistingEmailId(data.existingId);
        }
        if (data.error && data.error.toLowerCase().includes("verification")) {
          setCaptchaError(data.error);
        }
      }
    } catch {
      setOtpMsg("Network error sending OTP. Please try again.");
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!enteredOtp || enteredOtp.length < 4) {
      setOtpMsg("Please enter the 6-digit OTP code.");
      return;
    }
    setOtpLoading(true);
    setOtpMsg("");
    try {
      const res = await fetch("/api/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.email, otp: enteredOtp }),
      });
      const data = await res.json();
      if (res.ok) {
        setIsOtpVerified(true);
        if (data.otpVerifiedToken) {
          setOtpVerifiedToken(data.otpVerifiedToken);
        }
        setOtpMsg("Email verified successfully! You can now submit your registration.");
      } else {
        setOtpMsg(data.error || "Invalid OTP code.");
      }
    } catch {
      setOtpMsg("Error verifying OTP code.");
    } finally {
      setOtpLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOtpVerified) {
      setErrorMsg("Please verify your email address via OTP before submitting.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          otpVerifiedToken,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.existingId) {
          setExistingEmailId(data.existingId);
        }
        if (res.status === 400 && data.error?.toLowerCase().includes("otp")) {
          resetOtpState();
        }
        throw new Error(data.error || "Registration submission failed.");
      }

      setSubmitSuccess(data.registration);
    } catch (err: any) {
      setErrorMsg(err.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const validateStep1 = () => {
    if (!formData.name.trim()) return "Please enter your full name.";
    if (!formData.email.trim() || !formData.email.includes("@"))
      return "Please enter a valid email address.";
    const phoneDigits = formData.phone.replace(/\D/g, "");
    if (phoneDigits.length < 10)
      return "Please enter a valid 10-digit phone number.";
    const ageNum = parseInt(formData.age, 10);
    if (!formData.age || isNaN(ageNum) || ageNum < 18 || ageNum > 85)
      return "Please enter a valid age (minimum 18 years).";
    if (!formData.dob) return "Please enter your date of birth.";
    const emergDigits = formData.emergencyContactNumber.replace(/\D/g, "");
    if (!formData.emergencyContactName.trim() || emergDigits.length < 10)
      return "Please enter emergency contact name and a valid 10-digit phone number.";
    return null;
  };

  const validateStep2 = () => {
    if (!formData.vehicleName.trim()) return "Please enter your vehicle make and model.";
    if (!formData.vehiclePlateNumber.trim())
      return "Please enter your vehicle registration / plate number.";
    if (!formData.displacement.trim()) return "Please enter engine displacement (e.g., 2200cc).";
    return null;
  };

  const validateStep3 = () => {
    if (!formData.drivingLicenseNumber.trim()) return "Please enter your Driving License number.";
    if (!formData.drivingLicenseFileBase64)
      return "Please upload your Driving License document/photo.";
    if (!formData.insurancePolicyNumber.trim()) return "Please enter your Insurance Policy number.";
    if (!formData.insuranceExpiryDate)
      return "Please enter your Insurance Policy expiry date.";
    if (!formData.insuranceFileBase64)
      return "Please upload your Insurance Paper document/photo.";
    return null;
  };

  const nextStep = async () => {
    setErrorMsg("");
    setExistingEmailId("");
    if (step === 1) {
      const err = validateStep1();
      if (err) {
        setErrorMsg(err);
        return;
      }
      setCheckingStep(true);
      try {
        const res = await fetch(
          `/api/check-email?email=${encodeURIComponent(formData.email.trim())}`
        );
        const data = await res.json();
        if (data.exists) {
          setExistingEmailId(data.id || "");
          setErrorMsg(
            `An entry with email "${formData.email.trim()}" is already registered (ID: ${data.id}). Track your status on the Status & Pay page or use a different email.`
          );
          return;
        }
      } catch {
        // Proceed if check fails temporarily; final submit checks again
      } finally {
        setCheckingStep(false);
      }
    } else if (step === 2) {
      const err = validateStep2();
      if (err) {
        setErrorMsg(err);
        return;
      }
    } else if (step === 3) {
      const err = validateStep3();
      if (err) {
        setErrorMsg(err);
        return;
      }
    }
    setStep((prev) => Math.min(prev + 1, 4));
  };

  const prevStep = () => {
    setErrorMsg("");
    setStep((prev) => Math.max(prev - 1, 1));
  };

  if (submitSuccess) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 sm:py-16 text-center">
        <div className="bg-[#121724] border border-white/10 rounded-2xl sm:rounded-3xl p-5 sm:p-10 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-[#C97B36]" />

          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto mb-4 sm:mb-6">
            <CheckCircle className="w-8 h-8 sm:w-10 sm:h-10" />
          </div>

          <span className="inline-block text-[10px] sm:text-xs uppercase tracking-widest font-mono font-bold px-3 py-1 bg-[#C97B36]/15 text-[#C97B36] border border-[#C97B36]/30 rounded-full mb-3">
            Scrutineering Entry Submitted
          </span>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-white mb-2 leading-tight">
            Welcome to TERRA <span className="text-[#C97B36]">TIGERS</span>!
          </h1>
          <p className="text-gray-300 text-xs sm:text-sm max-w-lg mx-auto mb-6">
            Your competitor registration and document uploads have been securely recorded.
          </p>

          <div className="bg-[#0b0f17] border border-white/10 rounded-xl p-4 sm:p-6 max-w-md mx-auto mb-6 sm:mb-8 text-left space-y-2.5">
            <div className="flex justify-between items-center text-xs border-b border-white/10 pb-2">
              <span className="text-gray-400">Registration ID:</span>
              <span className="font-mono font-bold text-[#C97B36] text-sm sm:text-base">{submitSuccess.id}</span>
            </div>
            <div className="flex justify-between items-center text-xs border-b border-white/10 py-2">
              <span className="text-gray-400">Competitor:</span>
              <span className="font-semibold text-white">{submitSuccess.name}</span>
            </div>
            <div className="flex justify-between items-center text-xs border-b border-white/10 py-2">
              <span className="text-gray-400">Category:</span>
              <span className="font-bold text-[#C97B36]">Class {submitSuccess.category}</span>
            </div>
            <div className="flex justify-between items-center text-xs pt-2">
              <span className="text-gray-400">Scrutiny Status:</span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <Clock className="w-3 h-3" /> Pending Stewards Review
              </span>
            </div>
          </div>

          <div className="bg-white/[0.03] border border-white/5 p-3.5 sm:p-4 rounded-xl text-xs text-gray-300 max-w-lg mx-auto mb-6 sm:mb-8 leading-relaxed">
            <strong className="text-[#C97B36]">Next Step: </strong>
            Technical stewards will inspect your Driving License, vehicle specifications, and insurance policy. Once verified, payment clearance will unlock on your <strong>Status & Payment Page</strong>.
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => router.push(`/status?id=${submitSuccess.id}`)}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#C97B36] text-white font-bold hover:bg-[#b86d2b] transition shadow-lg shadow-[#C97B36]/25 flex items-center justify-center gap-2 text-sm"
            >
              Track Status & Payment <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setSubmitSuccess(null);
                setStep(1);
                setIsOtpVerified(false);
                setOtpSent(false);
              }}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white/10 text-gray-300 font-semibold hover:bg-white/15 transition text-sm"
            >
              Submit Another Entry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 sm:py-10 md:py-12">
      {/* Hero Banner matching terra-tigers.com */}
      <div className="relative mb-6 sm:mb-8 p-5 sm:p-8 rounded-2xl sm:rounded-3xl bg-[#121724] border border-white/10 overflow-hidden shadow-2xl">
        {/* Subtle background image from terra-tigers.com */}
        <div
          className="absolute inset-0 bg-cover bg-center opacity-15 mix-blend-luminosity"
          style={{ backgroundImage: "url('/water_splash_jeep.webp')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0b0f17] via-[#0b0f17]/90 to-transparent" />

        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6">
          <div className="space-y-1.5 sm:space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-[10px] sm:text-xs font-mono text-[#C97B36] border border-[#C97B36]/30 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full font-bold">
                ESTD 2006
              </span>
              <span className="text-[10px] sm:text-xs font-mono text-gray-400 tracking-wider">
                OFFICIAL 4X4 SCRUTINEERING
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-white tracking-tight uppercase leading-tight sm:leading-none">
              TERRA <span className="text-[#C97B36]">TIGERS</span>
            </h1>
            <p className="text-xs sm:text-sm text-gray-300 max-w-xl leading-relaxed">
              Official competitor entry and vehicle scrutineering portal for the championship.
            </p>
          </div>

          <div className="flex-shrink-0 self-end sm:self-auto">
            <div className="w-12 h-12 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl bg-black/50 border border-white/15 p-1.5 sm:p-2 shadow-xl flex items-center justify-center">
              <img
                src="/terra_tigers_logo.png"
                alt="Terra Tigers Logo"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Step Progress Tracker (Shown on screens < 640px) */}
      <div className="block sm:hidden mb-6 bg-[#121724] border border-white/10 rounded-xl p-3.5 shadow-md">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-mono text-[#C97B36] font-bold text-[11px] uppercase">
            STEP {step} OF 4
          </span>
          <span className="text-white font-bold text-xs truncate max-w-[180px]">
            {stepsList[step - 1].label}
          </span>
        </div>
        {/* Progress Line */}
        <div className="w-full h-1.5 bg-[#0b0f17] rounded-full overflow-hidden mb-3 border border-white/5">
          <div
            className="h-full bg-gradient-to-r from-[#C97B36] to-amber-500 transition-all duration-300 rounded-full"
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>
        {/* Step indicator pills */}
        <div className="grid grid-cols-4 gap-1.5">
          {stepsList.map((item) => (
            <div
              key={item.num}
              className={`py-1.5 px-1 rounded-lg text-center text-[10px] font-mono font-bold transition flex items-center justify-center gap-1 ${
                step === item.num
                  ? "bg-[#C97B36] text-white shadow"
                  : item.num < step
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                  : "bg-[#0b0f17] text-gray-500 border border-white/5"
              }`}
            >
              <span>{item.num}.</span>
              <span className="truncate">{item.shortLabel}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Desktop Step Progress Tracker (Shown on screens >= 640px) */}
      <div className="hidden sm:grid grid-cols-4 gap-2.5 sm:gap-3 mb-8">
        {stepsList.map((item) => {
          const Icon = item.icon;
          const isActive = step === item.num;
          const isDone = step > item.num;
          return (
            <div
              key={item.num}
              className={`p-3 sm:p-3.5 rounded-xl border text-center transition-all flex flex-col justify-center min-h-[64px] ${
                isActive
                  ? "bg-[#121724] border-[#C97B36] text-[#C97B36] shadow-lg shadow-[#C97B36]/15 ring-1 ring-[#C97B36]/30"
                  : isDone
                  ? "bg-[#121724]/60 border-emerald-500/40 text-emerald-400"
                  : "bg-[#0b0f17] border-white/10 text-gray-500"
              }`}
            >
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold mb-0.5">
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span className="font-mono">Step {item.num}</span>
              </div>
              <p className="text-[11px] font-medium truncate">{item.label}</p>
            </div>
          );
        })}
      </div>

      {/* Main Form Card */}
      <div className="bg-[#121724] border border-white/10 rounded-2xl sm:rounded-3xl p-4 sm:p-8 md:p-10 shadow-2xl relative">
        {errorMsg && (
          <div className="mb-6 p-3.5 sm:p-4 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs sm:text-sm flex items-start gap-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-400" />
            <div className="space-y-2 flex-1">
              <div>
                <p className="font-semibold">Action Required</p>
                <p className="text-xs text-red-200 mt-0.5">{errorMsg}</p>
              </div>
              {existingEmailId && (
                <button
                  type="button"
                  onClick={() => router.push(`/status?id=${encodeURIComponent(existingEmailId)}`)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C97B36] text-white text-xs font-bold hover:bg-[#b86d2b] transition"
                >
                  Open Status & Payment ({existingEmailId}) <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {/* STEP 1: Driver & Medical */}
          {step === 1 && (
            <div className="space-y-5 sm:space-y-6">
              <div className="border-b border-white/10 pb-3 sm:pb-4">
                <h2 className="text-base sm:text-xl font-bold text-white flex items-center gap-2">
                  <User className="w-4 h-4 sm:w-5 sm:h-5 text-[#C97B36] flex-shrink-0" />
                  Competitor Profile & Medical Record
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  Required for event insurance and track ambulance medical crew readiness.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full min-w-0 bg-[#0b0f17] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                    Email Address * (For OTP)
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="competitor@example.com"
                    className="w-full min-w-0 bg-[#0b0f17] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                    Phone / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="+91 9876543210"
                    className="w-full min-w-0 bg-[#0b0f17] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  <div>
                    <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                      Age *
                    </label>
                    <input
                      type="number"
                      name="age"
                      min="18"
                      max="80"
                      value={formData.age}
                      onChange={handleChange}
                      placeholder="e.g. 28"
                      className="w-full min-w-0 bg-[#0b0f17] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                      Sex *
                    </label>
                    <select
                      name="sex"
                      value={formData.sex}
                      onChange={handleChange}
                      className="w-full min-w-0 bg-[#0b0f17] border border-white/10 rounded-xl px-3 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                    Date of Birth *
                  </label>
                  <input
                    type="date"
                    name="dob"
                    value={formData.dob}
                    onChange={handleChange}
                    className="w-full min-w-0 bg-[#0b0f17] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                    Blood Group *
                  </label>
                  <select
                    name="bloodGroup"
                    value={formData.bloodGroup}
                    onChange={handleChange}
                    className="w-full min-w-0 bg-[#0b0f17] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition font-bold text-[#C97B36]"
                  >
                    <option value="A+">A+</option>
                    <option value="A-">A-</option>
                    <option value="B+">B+</option>
                    <option value="B-">B-</option>
                    <option value="O+">O+</option>
                    <option value="O-">O-</option>
                    <option value="AB+">AB+</option>
                    <option value="AB-">AB-</option>
                  </select>
                </div>
              </div>

              {/* Emergency Contact */}
              <div className="bg-[#0b0f17] p-3.5 sm:p-5 rounded-xl border border-white/10 space-y-3">
                <h3 className="text-xs font-mono font-bold text-[#C97B36] uppercase flex items-center gap-2">
                  <Phone className="w-4 h-4 flex-shrink-0" /> Mandatory Emergency Contact
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                      Contact Name *
                    </label>
                    <input
                      type="text"
                      name="emergencyContactName"
                      value={formData.emergencyContactName}
                      onChange={handleChange}
                      placeholder="e.g. Sunita Sharma"
                      className="w-full min-w-0 bg-[#121724] border border-white/10 rounded-lg px-3 py-2 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                      Relation *
                    </label>
                    <input
                      type="text"
                      name="emergencyContactRelation"
                      value={formData.emergencyContactRelation}
                      onChange={handleChange}
                      placeholder="e.g. Spouse / Father"
                      className="w-full min-w-0 bg-[#121724] border border-white/10 rounded-lg px-3 py-2 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                      Emergency Number *
                    </label>
                    <input
                      type="tel"
                      name="emergencyContactNumber"
                      value={formData.emergencyContactNumber}
                      onChange={handleChange}
                      placeholder="+91 9988776655"
                      className="w-full min-w-0 bg-[#121724] border border-white/10 rounded-lg px-3 py-2 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36]"
                    />
                  </div>
                </div>
              </div>

              {/* Medical Information */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                    Known Medical Issues (e.g. Asthma, Allergies, or None)
                  </label>
                  <input
                    type="text"
                    name="medicalIssues"
                    value={formData.medicalIssues}
                    onChange={handleChange}
                    placeholder="None"
                    className="w-full min-w-0 bg-[#0b0f17] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition"
                  />
                </div>

                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                    Any Regular Medication (or None)
                  </label>
                  <input
                    type="text"
                    name="medication"
                    value={formData.medication}
                    onChange={handleChange}
                    placeholder="None"
                    className="w-full min-w-0 bg-[#0b0f17] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Vehicle & Category */}
          {step === 2 && (
            <div className="space-y-5 sm:space-y-6">
              <div className="border-b border-white/10 pb-3 sm:pb-4">
                <h2 className="text-base sm:text-xl font-bold text-white flex items-center gap-2">
                  <Car className="w-4 h-4 sm:w-5 sm:h-5 text-[#C97B36] flex-shrink-0" />
                  Vehicle Scrutineering & Competition Class
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  Specify vehicle specifications and choose your championship category.
                </p>
              </div>

              {/* Category selector */}
              <div>
                <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-3 uppercase font-mono">
                  Select Championship Class *
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
                  {[
                    {
                      cat: "R1",
                      name: "Stock / Trail",
                      desc: "Stock 4x4 vehicles with standard engine & factory suspension.",
                      fee: APP_CONFIG.fees.R1,
                    },
                    {
                      cat: "R2",
                      name: "Modified 4x4",
                      desc: "Lifted 4x4, diff lockers, upgraded shocks & recovery winch.",
                      fee: APP_CONFIG.fees.R2,
                    },
                    {
                      cat: "R3",
                      name: "Extreme Pro",
                      desc: "Custom buggies, portal axles, extreme tire sizes & trophy rigs.",
                      fee: APP_CONFIG.fees.R3,
                    },
                  ].map((item) => {
                    const isSelected = formData.category === item.cat;
                    return (
                      <div
                        key={item.cat}
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            category: item.cat as RallyCategory,
                          }))
                        }
                        className={`p-4 rounded-xl border cursor-pointer transition-all ${
                          isSelected
                            ? "bg-[#C97B36]/15 border-[#C97B36] shadow-lg shadow-[#C97B36]/15 ring-2 ring-[#C97B36]/40"
                            : "bg-[#0b0f17] border-white/10 hover:border-white/25"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className={`text-base sm:text-lg font-black ${
                              isSelected ? "text-[#C97B36]" : "text-white"
                            }`}
                          >
                            Category {item.cat}
                          </span>
                          <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[#C97B36]">
                            ₹{item.fee.toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-gray-200 mb-1">{item.name}</p>
                        <p className="text-[11px] text-gray-400 leading-relaxed">{item.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                    Vehicle Make & Model *
                  </label>
                  <input
                    type="text"
                    name="vehicleName"
                    value={formData.vehicleName}
                    onChange={handleChange}
                    placeholder="e.g. Mahindra Thar CRDe / Gypsy King"
                    className="w-full min-w-0 bg-[#0b0f17] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                    Registration / Plate Number *
                  </label>
                  <input
                    type="text"
                    name="vehiclePlateNumber"
                    value={formData.vehiclePlateNumber}
                    onChange={handleChange}
                    placeholder="e.g. TN 01 AB 1234"
                    className="w-full min-w-0 bg-[#0b0f17] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition uppercase font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                    Fuel Type *
                  </label>
                  <select
                    name="fuelType"
                    value={formData.fuelType}
                    onChange={handleChange}
                    className="w-full min-w-0 bg-[#0b0f17] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition"
                  >
                    <option value="Diesel">Diesel</option>
                    <option value="Petrol">Petrol</option>
                    <option value="EV">Electric (EV)</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                    Engine Displacement (cc) *
                  </label>
                  <input
                    type="text"
                    name="displacement"
                    value={formData.displacement}
                    onChange={handleChange}
                    placeholder="e.g. 1300cc / 2200cc"
                    className="w-full min-w-0 bg-[#0b0f17] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition"
                    required
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Documents & Scrutiny */}
          {step === 3 && (
            <div className="space-y-5 sm:space-y-6">
              <div className="border-b border-white/10 pb-3 sm:pb-4">
                <h2 className="text-base sm:text-xl font-bold text-white flex items-center gap-2">
                  <FileCheck className="w-4 h-4 sm:w-5 sm:h-5 text-[#C97B36] flex-shrink-0" />
                  License & Insurance Documentation
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  Upload clear copies of your Driving License and Insurance papers for scrutineering.
                </p>
              </div>

              {/* Driving License */}
              <div className="bg-[#0b0f17] p-4 sm:p-5 rounded-xl border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs sm:text-sm font-bold text-white">
                    1. Driving License Verification
                  </h3>
                  {formData.drivingLicenseFileBase64 && (
                    <span className="text-[11px] text-emerald-400 font-medium flex items-center gap-1 font-mono">
                      <CheckCircle className="w-3.5 h-3.5" /> File Selected
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                  <div>
                    <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                      Driving License Number *
                    </label>
                    <input
                      type="text"
                      name="drivingLicenseNumber"
                      value={formData.drivingLicenseNumber}
                      onChange={handleChange}
                      placeholder="e.g. DL-1420110012345"
                      className="w-full min-w-0 bg-[#121724] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition font-mono uppercase"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                      Upload License Copy (Image / PDF) *
                    </label>
                    <label className="flex items-center justify-center px-4 py-2.5 sm:py-3 bg-[#121724] border border-dashed border-gray-600 hover:border-[#C97B36] rounded-xl cursor-pointer text-xs text-gray-300 transition overflow-hidden">
                      <Upload className="w-4 h-4 mr-2 text-[#C97B36] flex-shrink-0" />
                      <span className="truncate">
                        {formData.drivingLicenseFileName || "Choose photo or PDF"}
                      </span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={(e) => handleFileChange(e, "dl")}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Insurance Policy */}
              <div className="bg-[#0b0f17] p-4 sm:p-5 rounded-xl border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs sm:text-sm font-bold text-white">
                    2. Vehicle Comprehensive Insurance
                  </h3>
                  {formData.insuranceFileBase64 && (
                    <span className="text-[11px] text-emerald-400 font-medium flex items-center gap-1 font-mono">
                      <CheckCircle className="w-3.5 h-3.5" /> File Selected
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                  <div>
                    <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                      Policy Number *
                    </label>
                    <input
                      type="text"
                      name="insurancePolicyNumber"
                      value={formData.insurancePolicyNumber}
                      onChange={handleChange}
                      placeholder="e.g. POL-889923410"
                      className="w-full min-w-0 bg-[#121724] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition font-mono uppercase"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                      Expiry Date *
                    </label>
                    <input
                      type="date"
                      name="insuranceExpiryDate"
                      value={formData.insuranceExpiryDate}
                      onChange={handleChange}
                      className="w-full min-w-0 bg-[#121724] border border-white/10 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-base sm:text-sm text-white focus:outline-none focus:border-[#C97B36] transition"
                      required
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-1">
                    <label className="block text-[11px] sm:text-xs font-semibold text-gray-300 mb-1.5 uppercase font-mono">
                      Upload Insurance Paper *
                    </label>
                    <label className="flex items-center justify-center px-4 py-2.5 sm:py-3 bg-[#121724] border border-dashed border-gray-600 hover:border-[#C97B36] rounded-xl cursor-pointer text-xs text-gray-300 transition overflow-hidden">
                      <Upload className="w-4 h-4 mr-2 text-[#C97B36] flex-shrink-0" />
                      <span className="truncate">
                        {formData.insuranceFileName || "Choose photo or PDF"}
                      </span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={(e) => handleFileChange(e, "insurance")}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: OTP Verification & Submission */}
          {step === 4 && (
            <div className="space-y-5 sm:space-y-6">
              <div className="border-b border-white/10 pb-3 sm:pb-4">
                <h2 className="text-base sm:text-xl font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 text-[#C97B36] flex-shrink-0" />
                  Email OTP Verification & Final Submission
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  Verify your email to guarantee that you receive scrutineering status updates and payment clearance.
                </p>
              </div>

              {/* Review Summary */}
              <div className="bg-[#0b0f17] border border-white/10 rounded-xl p-4 sm:p-5 text-xs space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 font-semibold text-gray-300 border-b border-white/10 pb-2">
                  <span>Entry Summary:</span>
                  <span className="text-[#C97B36] font-mono font-bold text-sm">
                    Class {formData.category} — ₹{APP_CONFIG.fees[formData.category].toLocaleString()}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-gray-400 pt-1">
                  <div>Driver: <strong className="text-white">{formData.name}</strong></div>
                  <div>Phone: <strong className="text-white">{formData.phone}</strong></div>
                  <div>Vehicle: <strong className="text-white">{formData.vehicleName}</strong></div>
                  <div>Plate: <strong className="text-white font-mono">{formData.vehiclePlateNumber}</strong></div>
                  <div>Blood Group: <strong className="text-red-400 font-bold">{formData.bloodGroup}</strong></div>
                  <div>Displacement: <strong className="text-white">{formData.displacement}</strong></div>
                </div>
              </div>

              {/* OTP Box */}
              <div className="bg-[#121724] border border-[#C97B36]/40 rounded-xl p-4 sm:p-6 terra-glow">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#C97B36]/20 text-[#C97B36] flex items-center justify-center flex-shrink-0">
                    <Mail className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs sm:text-sm font-bold text-white">Email Verification Code</h3>
                      <button
                        type="button"
                        onClick={() => {
                          resetOtpState();
                          setErrorMsg("");
                          setStep(1);
                        }}
                        className="text-[11px] font-mono text-[#C97B36] hover:underline font-bold"
                      >
                        Change Email
                      </button>
                    </div>
                    <p className="text-[11px] sm:text-xs text-gray-400 truncate">
                      Sending OTP to: <strong className="text-[#C97B36] font-mono">{formData.email}</strong>
                    </p>
                  </div>
                </div>

                {!isOtpVerified ? (
                  <div className="space-y-4">
                    {/* Verification Code */}
                    {!otpSent && (
                      <CaptchaBox
                        refreshTrigger={captchaRefresh}
                        onValueChange={(tok, code) => {
                          setCaptchaToken(tok);
                          setCaptchaCode(code);
                          setCaptchaError("");
                        }}
                        error={captchaError}
                      />
                    )}

                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        maxLength={6}
                        value={enteredOtp}
                        onChange={(e) => setEnteredOtp(e.target.value)}
                        placeholder="Enter 6-digit OTP"
                        disabled={!otpSent}
                        className="w-full sm:w-52 bg-[#0b0f17] border border-white/10 rounded-xl px-4 py-2.5 sm:py-3 text-center text-lg tracking-widest font-mono text-white focus:outline-none focus:border-[#C97B36] transition disabled:opacity-50"
                      />

                      {!otpSent ? (
                        <button
                          type="button"
                          onClick={handleSendOtp}
                          disabled={otpLoading}
                          className="w-full sm:w-auto px-6 py-2.5 sm:py-3 rounded-xl bg-[#C97B36] text-white font-bold hover:bg-[#b86d2b] transition shadow-md shadow-[#C97B36]/20 disabled:opacity-50 text-sm whitespace-nowrap"
                        >
                          {otpLoading ? "Sending Code..." : "Send Verification OTP"}
                        </button>
                      ) : (
                        <div className="flex gap-2 w-full sm:w-auto">
                          <button
                            type="button"
                            onClick={handleVerifyOtp}
                            disabled={otpLoading || !enteredOtp}
                            className="flex-1 sm:flex-initial px-6 py-2.5 sm:py-3 rounded-xl bg-emerald-500 text-black font-bold hover:bg-emerald-400 transition disabled:opacity-50 text-sm whitespace-nowrap"
                          >
                            {otpLoading ? "Checking..." : "Verify OTP"}
                          </button>
                          <button
                            type="button"
                            onClick={resetOtpState}
                            disabled={otpLoading}
                            className="px-4 py-2.5 sm:py-3 rounded-xl bg-white/10 text-gray-300 text-xs font-semibold hover:bg-white/15 transition"
                          >
                            Resend
                          </button>
                        </div>
                      )}
                    </div>

                    {devOtpCode && (
                      <div className="p-2.5 rounded-lg bg-[#C97B36]/10 border border-[#C97B36]/30 text-[#C97B36] text-xs flex items-center justify-between font-mono">
                        <span>Verification Code: <strong>{devOtpCode}</strong></span>
                        <button
                          type="button"
                          onClick={() => setEnteredOtp(devOtpCode)}
                          className="underline text-[11px] font-bold hover:text-white"
                        >
                          Auto-Fill
                        </button>
                      </div>
                    )}

                    {otpMsg && (
                      <p className="text-xs text-[#C97B36] font-medium">{otpMsg}</p>
                    )}
                  </div>
                ) : (
                  <div className="p-3.5 sm:p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs sm:text-sm flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                    <div>
                      <p className="font-bold">Email Verified Successfully!</p>
                      <p className="text-xs text-emerald-200">
                        You can now click Submit Registration below.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Form Navigation Controls */}
          <div className="mt-8 pt-6 border-t border-white/10 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={prevStep}
                className="w-full sm:w-auto px-5 py-2.5 sm:py-3 rounded-xl bg-[#0b0f17] border border-white/10 text-gray-300 text-sm font-semibold hover:bg-white/5 transition flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            ) : (
              <div className="hidden sm:block" />
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={nextStep}
                disabled={checkingStep}
                className="w-full sm:w-auto px-6 sm:px-8 py-2.5 sm:py-3 rounded-xl bg-[#C97B36] text-white text-sm font-bold hover:bg-[#b86d2b] transition shadow-md shadow-[#C97B36]/20 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {checkingStep ? "Checking Email..." : <>Continue <ArrowRight className="w-4 h-4" /></>}
              </button>
            ) : (
              <button
                type="submit"
                disabled={isSubmitting || !isOtpVerified}
                className="w-full sm:w-auto px-6 sm:px-8 py-3 rounded-xl bg-[#C97B36] text-white font-extrabold hover:bg-[#b86d2b] transition shadow-xl shadow-[#C97B36]/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm sm:text-base"
              >
                {isSubmitting ? (
                  <>Uploading & Submitting...</>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" /> Submit Scrutineering Entry
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
