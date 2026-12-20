# EssayCraft AI

**Transform Ideas into Intelligence.**

EssayCraft AI is a full-stack, cross-platform Progressive Web App (PWA) for academic writing, exact-word essay outlining, source-grounded research, evidence-based claim verification, interactive concept mapping, and rich document editing.

## Project Structure

```text
/
├── public/                 # Vector SVG icon and full-bleed PNG PWA icons
├── server/
│   ├── auth.ts             # Firebase ID token verification (jose JWKS) & admin check
│   └── gemini.ts           # Server-side @google/genai client, mode prompts & safe source parser
├── server.ts               # Express + Vite middleware server (API routes, rate limits, Zod validation)
├── src/
│   ├── assets/images/      # Generated obsidian brand visuals
│   ├── components/
│   │   ├── modules/        # 14 specialized workspace modules (Home, Assistant, Outline, Research, Truth, Canvas, Writing, Ideas, Professor, Documents, Analytics, Library, Settings, Admin)
│   │   ├── AuthModal.tsx
│   │   ├── BrandVisuals.tsx
│   │   ├── CommandPalette.tsx
│   │   ├── ErrorBoundary.tsx
│   │   ├── InfoModal.tsx
│   │   ├── LandingPage.tsx
│   │   ├── MarkdownRenderer.tsx
│   │   ├── PWAInstallButton.tsx
│   │   └── WorkspaceShell.tsx
│   ├── contexts/           # AuthContext (Firebase Auth) & WorkspaceContext (state + cloud sync)
│   ├── hooks/              # usePWAInstall & online/offline status detection
│   ├── lib/firebase.ts     # Firebase client initialization (explicit database ID)
│   ├── services/           # aiClient.ts (SSE/JSON API client) & firestoreStore.ts
│   ├── types/essaycraft.ts # Shared TypeScript types & mode definitions
│   └── utils/              # wordAllocation, passwordStrength, citations, safeUrl, exporters + *.test.ts
├── firestore.rules         # Deployed ownership-based Firestore security rules
├── storage.rules           # Owner-isolated academic upload rules (10 MB, MIME allowlist)
├── firebase-blueprint.json # Database schema blueprint
├── .env.example            # Environment variable template (no secrets)
└── vite.config.ts          # Vite + Tailwind v4 + VitePWA Workbox configuration
```

## Environment Variables

Copy `.env.example` to `.env` or set secrets in your hosting provider:

```env
GEMINI_API_KEY="MY_GEMINI_API_KEY"
APP_URL="MY_APP_URL"
FIREBASE_PROJECT_ID="reliable-hill-4f6vf"
ADMIN_EMAILS="admin@example.com"
```

- `GEMINI_API_KEY` is required for live AI generation, streaming chat, outlines, research grounding, verification, analysis, and document processing. Never put it in `VITE_*` variables or frontend code.
- `ADMIN_EMAILS` is a comma-separated list of **email-verified** accounts permitted to access `/api/admin/metrics`.

## Firebase Setup

- **Provisioned Project**: `reliable-hill-4f6vf`
- **Firestore Database**: `ai-studio-a3e6a710-5ecc-43c6-9b1b-1c4bc56fc2f9`
- **Google Sign-In**: Enabled by default.
- **Email/Password Sign-In**: Enable manually in **Firebase Console → Authentication → Sign-in method → Email/Password** so email registration, login, verification emails, and password resets function.
- **Admin Registry**: Grant client-side admin UI visibility by creating a document at `/admins/{uid}` in Firestore (clients cannot write to `/admins`).
- **Security Rules**:
  - `firestore.rules`: Deployed default-deny, ownership-based rules isolating private profiles, conversations, outlines, documents, research reports, verifications, and knowledge maps.
  - `storage.rules`: Owner-isolated `/users/{uid}/uploads/{fileName}` rules restricting uploads to 10 MB and academic MIME types (PDF, DOCX, TXT, MD, PNG, JPEG, WebP). Deploy via Firebase CLI or Console before exposing file storage publicly.

## Installation & Scripts

```bash
npm install
npm run dev      # Express + Vite dev server on http://localhost:3000
npm run lint     # TypeScript type checking (tsc --noEmit)
npm test         # Node built-in test runner for pure utilities
npm run build    # Production Vite build + PWA manifest & service worker
npm start        # Production server (node server.ts)
```

## PWA Installation

- **Desktop / Android (Chrome, Edge, Samsung Internet)**: Click **Install App** in the header/hero or use the browser address bar install icon.
- **iOS / iPadOS (Safari)**: Tap **Share → Add to Home Screen → Add**.
- Locally saved drafts and outlines remain available offline via `localStorage` and Workbox caching; live AI requests require an internet connection.

## GitHub & Vercel Deployment

1. Push the repository to GitHub (never commit `.env` or real API keys).
2. For full-stack Node hosting (Cloud Run, Render, Railway, Fly.io), run `npm run build` followed by `npm start` with `NODE_ENV=production` and environment secrets configured.
3. For Vercel deployment, configure `GEMINI_API_KEY`, `FIREBASE_PROJECT_ID`, and `ADMIN_EMAILS` in Project Settings → Environment Variables, and adapt `server.ts` routes to Vercel Serverless Functions (`api/*.ts`) or host the Express backend separately and proxy `/api/*` via `vercel.json`.

## Troubleshooting

- **`auth/operation-not-allowed` during Email/Password sign-up**: Enable Email/Password in Firebase Console → Authentication → Sign-in method.
- **HTTP 503 `GEMINI_API_KEY is not configured`**: Add `GEMINI_API_KEY` to your server environment secrets and restart the server.
- **HTTP 403 on `/api/admin/metrics`**: Sign in with a verified email listed in `ADMIN_EMAILS`.
- **Voice input unavailable**: Browser speech recognition is unsupported in some browsers (e.g., Firefox/certain mobile webviews); use text input directly.
- **Document Intelligence upload rejected**: Instant analysis accepts PDF, DOCX, TXT, MD, PNG, JPEG, and WebP up to 2.5 MB.
