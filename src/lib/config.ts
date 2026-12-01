const cleanEnv = (val?: string) => (val ? val.trim() : "");

const cleanPrivateKey = (val?: string) => {
  if (!val) return "";
  return val
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\\n/g, "\n");
};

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
    id: cleanEnv(process.env.NEXT_PUBLIC_UPI_ID) || "terratigers@upi",
    payeeName:
      cleanEnv(process.env.NEXT_PUBLIC_UPI_NAME) || "TERRATIGERS MOTORSPORTS",
  },

  // Admin credentials (simple secure PIN or env variable)
  adminPin: cleanEnv(process.env.ADMIN_PIN) || "TT2026ADMIN",

  // Storage settings
  google: {
    serviceAccountEmail: cleanEnv(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL),
    privateKey: cleanPrivateKey(process.env.GOOGLE_PRIVATE_KEY),
    sheetId: cleanEnv(process.env.GOOGLE_SHEET_ID),
    driveFolderId: cleanEnv(process.env.GOOGLE_DRIVE_FOLDER_ID),
    driveWebhookUrl: cleanEnv(process.env.GOOGLE_DRIVE_WEBHOOK_URL),
    oauthClientId: cleanEnv(process.env.GOOGLE_OAUTH_CLIENT_ID),
    oauthClientSecret: cleanEnv(process.env.GOOGLE_OAUTH_CLIENT_SECRET),
    oauthRefreshToken: cleanEnv(process.env.GOOGLE_OAUTH_REFRESH_TOKEN),
  },

  // Email / SMTP settings for OTP
  smtp: {
    host: cleanEnv(process.env.SMTP_HOST),
    port: parseInt(cleanEnv(process.env.SMTP_PORT) || "587", 10),
    user: cleanEnv(process.env.SMTP_USER),
    pass: cleanEnv(process.env.SMTP_PASS),
    from:
      cleanEnv(process.env.SMTP_FROM) ||
      '"TERRATIGERS Team" <no-reply@terratigers.com>',
  },
};
