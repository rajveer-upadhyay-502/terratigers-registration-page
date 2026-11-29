import Link from "next/link";
import { Shield, MapPin, Phone, Mail, ExternalLink } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#070a10] py-12 mt-auto text-xs text-gray-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Brand Info */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <img
                src="/terra_tigers_logo.png"
                alt="Terra Tigers Logo"
                className="w-10 h-10 object-contain"
              />
              <div>
                <span className="text-lg font-extrabold text-white tracking-tight">
                  TERRA <span className="text-[#C97B36]">TIGERS</span>
                </span>
                <p className="text-[10px] font-mono text-[#C97B36]">ESTD 2006 • INDIA</p>
              </div>
            </div>
            <p className="text-gray-400 leading-relaxed text-xs">
              Pioneers of structured off-road driving, SUV expeditions, technical 4x4 training, and organizers of India’s legendary Palar Challenge.
            </p>
          </div>

          {/* Headquarters */}
          <div className="space-y-2 text-xs">
            <span className="text-white font-bold uppercase tracking-wider block font-mono text-[11px]">
              Headquarters
            </span>
            <p className="flex items-start gap-2 text-gray-400">
              <MapPin className="w-4 h-4 text-[#C97B36] flex-shrink-0 mt-0.5" />
              <span>
                3B, Pushkar Ashna, 5-6 UR Nagar Main Road, Padi, Chennai, Tamil Nadu 600050, India
              </span>
            </p>
            <p className="flex items-center gap-2 text-gray-400 pt-1">
              <Phone className="w-4 h-4 text-[#C97B36] flex-shrink-0" />
              <span>+91 98400 66657</span>
            </p>
            <p className="flex items-center gap-2 text-gray-400">
              <Mail className="w-4 h-4 text-[#C97B36] flex-shrink-0" />
              <span>arkaprava.datta@gmail.com</span>
            </p>
          </div>

          {/* Links & Scrutineering */}
          <div className="space-y-2 text-xs">
            <span className="text-white font-bold uppercase tracking-wider block font-mono text-[11px]">
              Official Resources
            </span>
            <ul className="space-y-1.5 text-gray-400">
              <li>
                <a
                  href="https://terra-tigers.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#C97B36] flex items-center gap-1 transition"
                >
                  terra-tigers.com <ExternalLink className="w-3 h-3" />
                </a>
              </li>
              <li>
                <Link href="/" className="hover:text-[#C97B36] transition">
                  Competitor Scrutineering Registration
                </Link>
              </li>
              <li>
                <Link href="/status" className="hover:text-[#C97B36] transition">
                  Track Scrutiny Status & UPI Payment
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-[#C97B36] transition">
                  Technical Stewards Verification
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-[11px] text-gray-500 text-center sm:text-left">
          <p>© 2006–2026 Terra Tigers India. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 sm:gap-4 text-gray-400">
            <span>The Palar Challenge</span>
            <span>•</span>
            <span>4x4 Scrutiny System</span>
            <span>•</span>
            <span>Official Event Portal</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
