import crypto from "crypto";

const CAPTCHA_SECRET = process.env.CAPTCHA_SECRET || "TERRATIGERS_2026_CAPTCHA_SECRET_KEY_9988";
const CAPTCHA_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes validity

// In-memory cache for used tokens to prevent replay attacks
const usedTokens = new Set<string>();

// Rate limiter store: key -> { count, resetAt }
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

export interface CaptchaChallenge {
  token: string;
  svgDataUrl: string;
  expiresAt: number;
}

// Generate human-friendly characters (excluding confusing ones like 0/O, 1/I/l)
const CHAR_SET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function generateRandomText(length = 5): string {
  let result = "";
  for (let i = 0; i < length; i++) {
    result += CHAR_SET[Math.floor(Math.random() * CHAR_SET.length)];
  }
  return result;
}

function createSignature(text: string, timestamp: number): string {
  return crypto
    .createHmac("sha256", CAPTCHA_SECRET)
    .update(`${text.toUpperCase()}:${timestamp}`)
    .digest("hex");
}

export function generateCaptcha(): CaptchaChallenge {
  const text = generateRandomText(5);
  const timestamp = Date.now();
  const signature = createSignature(text, timestamp);
  const token = Buffer.from(`${text.length}:${timestamp}:${signature}`).toString("base64");

  // Create SVG with visual noise, wavy lines, and Terra Tigers branding colors (#C97B36)
  const width = 180;
  const height = 55;

  // Background lines noise
  let noiseLines = "";
  for (let i = 0; i < 7; i++) {
    const x1 = Math.floor(Math.random() * width);
    const y1 = Math.floor(Math.random() * height);
    const x2 = Math.floor(Math.random() * width);
    const y2 = Math.floor(Math.random() * height);
    const stroke = i % 2 === 0 ? "rgba(201, 123, 54, 0.4)" : "rgba(255, 255, 255, 0.2)";
    noiseLines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="1.5" />`;
  }

  // Noise dots
  let noiseDots = "";
  for (let i = 0; i < 30; i++) {
    const cx = Math.floor(Math.random() * width);
    const cy = Math.floor(Math.random() * height);
    const r = (Math.random() * 1.5).toFixed(1);
    noiseDots += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="rgba(201, 123, 54, 0.5)" />`;
  }

  // Render individual rotated and skewed characters
  let textChars = "";
  const startX = 22;
  const stepX = 28;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const x = startX + i * stepX;
    const y = 35 + (Math.random() * 6 - 3);
    const angle = (Math.random() * 24 - 12).toFixed(1);
    const colors = ["#C97B36", "#E08D48", "#FFFFFF", "#D6904E", "#F3F4F6"];
    const color = colors[i % colors.length];

    textChars += `
      <text
        x="${x}"
        y="${y}"
        font-family="monospace"
        font-size="28"
        font-weight="bold"
        fill="${color}"
        transform="rotate(${angle}, ${x}, ${y})"
        letter-spacing="2"
      >${char}</text>
    `;
  }

  const rawSvg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect width="100%" height="100%" fill="#070a10" rx="8" />
      <rect width="100%" height="100%" fill="none" stroke="rgba(201, 123, 54, 0.3)" stroke-width="1" rx="8" />
      ${noiseLines}
      ${noiseDots}
      ${textChars}
    </svg>
  `.trim();

  const svgDataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(rawSvg)}`;

  return {
    token,
    svgDataUrl,
    expiresAt: timestamp + CAPTCHA_EXPIRY_MS,
  };
}

export function verifyCaptcha(userInput: string, token: string): { valid: boolean; error?: string } {
  if (!userInput || !token) {
    return { valid: false, error: "Please enter the security verification code." };
  }

  if (usedTokens.has(token)) {
    return { valid: false, error: "Verification code already used. Please refresh the captcha." };
  }

  try {
    const decoded = Buffer.from(token, "base64").toString("utf-8");
    const parts = decoded.split(":");
    if (parts.length !== 3) {
      return { valid: false, error: "Malformed captcha token." };
    }

    const [lenStr, timestampStr, signature] = parts;
    const length = parseInt(lenStr, 10);
    const timestamp = parseInt(timestampStr, 10);

    // Check expiration
    if (Date.now() - timestamp > CAPTCHA_EXPIRY_MS) {
      return { valid: false, error: "Security code has expired. Please refresh the captcha." };
    }

    const cleanInput = userInput.trim().toUpperCase();
    if (cleanInput.length !== length) {
      return { valid: false, error: "Incorrect verification code length." };
    }

    // Verify cryptographic signature
    const expectedSignature = createSignature(cleanInput, timestamp);
    const sigBuf = Buffer.from(signature, "hex");
    const expBuf = Buffer.from(expectedSignature, "hex");
    const isValid =
      sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

    if (!isValid) {
      return { valid: false, error: "Incorrect verification code. Please try again." };
    }

    // Mark as used to prevent replay
    usedTokens.add(token);
    // Cleanup old used tokens occasionally
    if (usedTokens.size > 2000) {
      usedTokens.clear();
    }

    return { valid: true };
  } catch (err) {
    console.error("Captcha verification error:", err);
    return { valid: false, error: "Security verification failed." };
  }
}

// Rate Limiter for brute-force prevention
export function checkRateLimit(
  identifier: string,
  maxAttempts = 5,
  windowMs = 60000
): { allowed: boolean; remainingAttempts: number; retryAfterSeconds: number } {
  const now = Date.now();
  const entry = rateLimitMap.get(identifier);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(identifier, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remainingAttempts: maxAttempts - 1, retryAfterSeconds: 0 };
  }

  if (entry.count >= maxAttempts) {
    const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
    return { allowed: false, remainingAttempts: 0, retryAfterSeconds: retryAfter };
  }

  entry.count++;
  return {
    allowed: true,
    remainingAttempts: maxAttempts - entry.count,
    retryAfterSeconds: 0,
  };
}

export function isRateLimitedOnly(
  identifier: string,
  maxAttempts = 5
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const entry = rateLimitMap.get(identifier);
  if (!entry || now > entry.resetAt) {
    if (entry && now > entry.resetAt) rateLimitMap.delete(identifier);
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.count >= maxAttempts) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function clearRateLimit(identifier: string): void {
  rateLimitMap.delete(identifier);
}
