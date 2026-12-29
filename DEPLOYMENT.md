# Web Deployment Guide

## Option A: Split Hosting (Vercel Frontend + Render Backend)

1. **MongoDB Atlas**
   - Ensure your cluster allows connections from your backend host (e.g. `0.0.0.0/0` or Render outbound IPs).
2. **Backend on Render (uses `render.yaml`)**
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
   - Set environment variables:
     - `MONGODB_URI`: your Atlas connection string
     - `JWT_SECRET`: long random secret
     - `CLIENT_URL`: your deployed frontend URL (comma-separated if multiple, e.g. `https://your-app.vercel.app`)
     - `GEMINI_API_KEY`: your Gemini API key
     - `GEMINI_MODEL`: `gemini-3.5-flash-lite`
3. **Frontend on Vercel (uses `client/vercel.json`)**
   - Root Directory: `client`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Environment Variable:
     - `VITE_API_URL`: `https://<your-render-service>.onrender.com/api`

## Option B: Single Host (Express serves `client/dist`)
1. Build the frontend: `cd client && npm install && npm run build`
2. Set `SERVE_CLIENT=true` in the server environment.
3. Start the server: `cd server && npm install && npm start`
