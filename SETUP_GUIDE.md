# 🏁 TERRATIGERS 2026 — Complete Setup & Deployment Guide

This document explains how the registration portal operates and how to link your **Google Drive**, **Google Sheets**, and **Email OTP** services.

---

## 🚀 Quick Start (Testing Locally)

The system includes a **built-in local storage fallback** and **dev OTP generator**. You can run and test the complete end-to-end workflow immediately without setting up Google Cloud:

1. Open a terminal in this folder.
2. Run the development server:
   ```bash
   npm run dev
   ```
3. Open [http://localhost:3000](http://localhost:3000) in your browser:
   - **`/`**: Participant Registration Form (4-Step process with Email OTP).
   - **`/status`**: Participant Scrutineering Status & Live UPI QR Payment Page.
   - **`/admin`**: Admin Scrutiny & Analytics Portal (Default PIN: `TT2026ADMIN`).
   - **`/pass/[id]`**: Official Competitor Scrutineering Pass (Print & QR check-in).

---

## ☁️ Step-by-Step Google Drive & Google Sheets Integration

To have competitor documents (Driving License & Insurance) upload directly into **Google Drive** and participant records sync into **Google Sheets**:

### Part 1: Create a Google Cloud Project & Service Account

1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project (e.g. `TERRATIGERS-Motorsports`).
3. In the search bar at the top, search and enable these two APIs:
   - **Google Sheets API** -> Click **Enable**
   - **Google Drive API** -> Click **Enable**
4. Go to **APIs & Services** > **Credentials**.
5. Click **Create Credentials** > **Service Account**:
   - Service account name: `terratigers-storage`
   - Click **Create and Continue**, then click **Done**.
6. Click on the newly created service account email.
7. Go to the **Keys** tab > Click **Add Key** > **Create new key** > Select **JSON** > Click **Create**.
8. A JSON file will download to your computer. Open this JSON file in Notepad or VS Code. It contains:
   - `client_email` (e.g. `terratigers-storage@terratigers-motorsports.iam.gserviceaccount.com`)
   - `private_key` (begins with `-----BEGIN PRIVATE KEY-----`)

---

### Part 2: Setup the Google Sheet

1. Go to [Google Sheets](https://sheets.google.com/) and create a new blank spreadsheet.
2. Name it: `TERRATIGERS 2026 Competitor Registrations`.
3. Click the **Share** button at the top-right:
   - Paste the Service Account `client_email` from Part 1.
   - Set permission to **Editor**.
   - Uncheck "Notify people" and click **Share**.
4. Look at the spreadsheet URL in your browser:
   `https://docs.google.com/spreadsheets/d/`**`1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms`**`/edit`
   The bold string between `/d/` and `/edit` is your **`GOOGLE_SHEET_ID`**.

---

### Part 3: Setup the Google Drive Media Folder

1. Go to [Google Drive](https://drive.google.com/).
2. Create a new folder named `TERRATIGERS 2026 Scrutiny Uploads`.
3. Right-click the folder > **Share**:
   - Paste the Service Account `client_email`.
   - Set permission to **Editor**.
   - Click **Share**.
4. Open the folder and check its URL in the browser:
   `https://drive.google.com/drive/folders/`**`1a2b3c4d5e6f7g8h9i0jKlMnOpQrStUvW`**
   The string after `/folders/` is your **`GOOGLE_DRIVE_FOLDER_ID`**.

### Part 3B: Personal Google Drive Upload Bridge (Required for standard `@gmail.com` Drives)

> Google Cloud Service Accounts have `0 bytes` of personal Drive storage quota unless you use a Google Workspace **Shared Drive**. To upload documents directly into a regular `@gmail.com` Drive folder:

1. Open your Google Sheet → click **Extensions → Apps Script**.
2. Paste this code into `Code.gs`:
   ```javascript
   function doPost(e) {
     try {
       var data = JSON.parse(e.postData.contents);
       var folderId = data.folderId;
       var folder = folderId ? DriveApp.getFolderById(folderId) : DriveApp.getRootFolder();
       var blob = Utilities.newBlob(Utilities.base64Decode(data.base64), data.mimeType || "application/octet-stream", data.fileName);
       var file = folder.createFile(blob);
       file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
       return ContentService.createTextOutput(JSON.stringify({
         success: true,
         fileId: file.getId(),
         webViewLink: "https://drive.google.com/file/d/" + file.getId() + "/view"
       })).setMimeType(ContentService.MimeType.JSON);
     } catch (err) {
       return ContentService.createTextOutput(JSON.stringify({
         success: false,
         error: err.toString()
       })).setMimeType(ContentService.MimeType.JSON);
     }
   }
   ```
3. Click **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Authorize once and copy the **Web App URL** into `GOOGLE_DRIVE_WEBHOOK_URL` in `.env.local` and your Vercel Environment Variables.
5. *(Note: Even if `GOOGLE_DRIVE_WEBHOOK_URL` is omitted, the portal automatically stores uploaded files in a hidden `_Files` tab inside your Google Sheet and serves them cleanly via `/api/files/...` on the website.)*

---

### Part 4: Put Credentials into `.env.local`

Open `.env.local` in this project folder and paste the values:

```env
ADMIN_PIN=TT2026ADMIN

NEXT_PUBLIC_UPI_ID=terratigers@upi
NEXT_PUBLIC_UPI_NAME=TERRATIGERS MOTORSPORTS

GOOGLE_SERVICE_ACCOUNT_EMAIL=terratigers-storage@your-project.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC...\n-----END PRIVATE KEY-----\n"
GOOGLE_SHEET_ID=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms
GOOGLE_DRIVE_FOLDER_ID=1a2b3c4d5e6f7g8h9i0jKlMnOpQrStUvW
```

---

## ✉️ Email OTP Setup (Gmail App Password)

For live email delivery of 6-digit OTP codes:

1. Go to your [Google Account Security](https://myaccount.google.com/security).
2. Ensure **2-Step Verification** is turned ON.
3. In the search bar at the top of your Google Account, search for **App passwords**.
4. Create an App password (e.g. name it `TERRATIGERS Portal`).
5. Copy the 16-character password generated.
6. Put it in `.env.local`:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your-email@gmail.com
   SMTP_PASS=xxxx xxxx xxxx xxxx
   SMTP_FROM="TERRATIGERS Team" <your-email@gmail.com>
   ```

*(Note: If left empty, Dev Mode is automatically active and the OTP will show in the web form and terminal for testing).*

---

## 📱 UPI QR Code Customization

In `.env.local`, set your official event UPI ID and Payee Name:
```env
NEXT_PUBLIC_UPI_ID=yourname@okaxis
NEXT_PUBLIC_UPI_NAME=TERRATIGERS MOTORSPORTS
```
When a participant's scrutineering is approved, the portal automatically calculates their entry fee based on their chosen category (R1: ₹7,500, R2: ₹10,000, R3: ₹15,000) and displays a personalized UPI QR code along with a direct UPI payment link for smartphone browsers.


---

## 🛡️ CAPTCHA & Anti-Bruteforce Defense System

The portal includes a cryptographic, self-contained **Anti-Bot & Anti-Bruteforce Protection layer** running across all critical routes without requiring third-party API keys:

1. **Cryptographic Security Challenge**:
   - Generates skewed, distorted SVG security characters with Terra Tigers branding noise lines and dots.
   - Signs tokens using HMAC-SHA256 with timestamp validation (5-minute expiration).
   - Single-use replay protection: once a token is used, it cannot be intercepted or replayed by bots.

2. **Protected Routes & Defense Mechanisms**:
   - **Competitor Registration (`/`)**: Prevents automated bot submissions, mock spam entries, and email OTP bombing.
   - **Track Status & Lookup (`/status`)**: Rate-limits lookups and requires captcha to prevent scrapers from enumerating participant IDs or emails.
   - **Admin Scrutineering Portal (`/admin`)**: Captcha challenge on PIN login plus an IP-based rate limiter (max 5 failed attempts in 2 minutes, followed by an automatic lockout) to stop automated dictionary and brute-force attacks on the Admin PIN.
