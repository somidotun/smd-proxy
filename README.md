# SMD Proxy Server

Secure backend for the SMD Extension. Holds the API key — users never see it.

## Deploy Free on Render.com (5 minutes)

### Step 1 — Push this folder to GitHub
```bash
cd smd-proxy
git init
git add .
git commit -m "SMD proxy server"
git remote add origin https://github.com/YOUR_USERNAME/smd-proxy.git
git push -u origin main
```

### Step 2 — Deploy on Render
1. Go to [render.com](https://render.com) and sign up free
2. Click **New** → **Web Service**
3. Connect your GitHub repo
4. Fill in:
   - **Name:** `smd-proxy`
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
5. Click **Advanced** → **Add Environment Variable**
   - Key: `OPENROUTER_API_KEY`
   - Value: your `sk-or-v1-...` key from openrouter.ai
6. Click **Create Web Service**

### Step 3 — Get your URL
Render gives you a URL like: `https://smd-proxy.onrender.com`

### Step 4 — Update the extension
Open `src/background/service-worker.js` and update:
```js
const PROXY_URL = 'https://smd-proxy.onrender.com'; // ← your actual URL
```
Then reload the extension in chrome://extensions/

## That's it!
Users install the extension and click Summarize — no setup, no keys, works instantly.

## Notes
- Free Render tier spins down after 15 min inactivity — first request may take ~30s to wake up
- Rate limited to 30 requests/min to prevent abuse
- API key only lives in Render's environment variables — never in code
