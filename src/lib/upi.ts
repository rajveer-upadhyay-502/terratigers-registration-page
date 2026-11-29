import QRCode from "qrcode";
import { APP_CONFIG } from "./config";

export interface UpiPaymentDetails {
  upiUri: string;
  qrDataUrl: string;
  amount: number;
  payeeName: string;
  upiId: string;
  transactionNote: string;
}

export async function generateUpiPayment(
  registrationId: string,
  participantName: string,
  amount: number
): Promise<UpiPaymentDetails> {
  const upiId = APP_CONFIG.upi.id;
  const payeeName = APP_CONFIG.upi.payeeName;
  const transactionNote = `REG-${registrationId}-${participantName.substring(0, 10).trim()}`;

  // Standard UPI URI format: upi://pay?pa=...&pn=...&am=...&cu=INR&tn=...
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    payeeName
  )}&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(transactionNote)}`;

  // Generate high-resolution QR code
  const qrDataUrl = await QRCode.toDataURL(upiUri, {
    width: 380,
    margin: 2,
    color: {
      dark: "#0F1115",
      light: "#FFFFFF",
    },
    errorCorrectionLevel: "M",
  });

  return {
    upiUri,
    qrDataUrl,
    amount,
    payeeName,
    upiId,
    transactionNote,
  };
}
