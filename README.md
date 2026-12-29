# CA Sarthi 2.0 — Cloudflare Pages Edition

Personal AI Deep Mentor, 2-Pass Strict ICAI Handwritten Examiner, Exam Test Arena, and Study Vault built exclusively for **ICAI CA Foundation (New Scheme 2024+)**.

## 1-Click Deployment on Cloudflare Pages

### Step 1: Upload Code to a Fresh GitHub Repository
- Create a new repository on GitHub (e.g., `ca-sarthi-v2`).
- **From Phone (Easiest — Zero Folder Errors):**
  1. Open your empty GitHub repo → click **Add file → Upload files** (or click **`<> Code` → `Codespaces` → `Create codespace on main`**).
  2. In Codespaces, drag & drop `ca-sarthi-2.0-cloudflare.zip`, then run:
     ```bash
     unzip -o ca-sarthi-2.0-cloudflare.zip && rm ca-sarthi-2.0-cloudflare.zip
     git add . && git commit -m "Launch CA Sarthi 2.0" && git push
     ```
- **From PC/Laptop:** Extract the zip and push all files to your new GitHub repo root (`package.json`, `functions/`, `lib/`, `src/`).

### Step 2: Connect to Cloudflare Pages
1. Open **dash.cloudflare.com** → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select your `ca-sarthi-v2` GitHub repo.
3. Use these exact Build Settings:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Open **Environment variables (advanced)** and add:
   - **Variable name:** `GOOGLE_AI_API_KEY`
   - **Value:** Your Google AI Studio key (`...EcZQ` — you can also put multiple keys separated by commas for automatic rotation!)
   - *(Optional free backups — not mandatory)*:
     - `GROQ_API_KEY` (for instant text failover if Google is ever busy)
     - `OPENROUTER_API_KEY` (for DeepSeek R1 free reasoning failover)
5. Click **Save and Deploy**!

### Step 3: Verify Live Health
Once deployed, open `https://your-project.pages.dev/api/health` or click **Settings** inside the app — you will see a green **"Server Google API Key Connected"** confirmation. No student ever has to enter an API key!
