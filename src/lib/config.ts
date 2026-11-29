export const APP_CONFIG = {
  eventName: "TERRATIGERS Motorsport & Off-Road Championship",
  eventShortName: "TERRATIGERS 2026",
  eventYear: "2026",
  
  // Registration Fees by Category
  fees: {
    R1: 7500, // INR
    R2: 10000,
    R3: 15000,
  },
  
  // Default UPI details for payment
  upi: {
    id: process.env.NEXT_PUBLIC_UPI_ID || "terratigers@upi",
    payeeName: process.env.NEXT_PUBLIC_UPI_NAME || "TERRATIGERS MOTORSPORTS",
  },
  
  // Admin credentials (simple secure PIN or env variable)
  adminPin: process.env.ADMIN_PIN || "TT2026ADMIN",
  
  // Storage settings
  google: {
    serviceAccountEmail: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "",
    privateKey: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n") || "",
    sheetId: process.env.GOOGLE_SHEET_ID || "",
    driveFolderId: process.env.GOOGLE_DRIVE_FOLDER_ID || "",
  },
  
  // Email / SMTP settings for OTP
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: parseInt(process.env.SMTP_PORT || "587", 10),
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || '"TERRATIGERS Team" <no-reply@terratigers.com>',
  },
};
