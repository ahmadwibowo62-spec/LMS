import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  isBootstrapAdmin: boolean;
}

interface AuthenticatedRequest extends Request {
  verifiedUser?: VerifiedFirebaseUser;
}

interface AkmQuestionInput {
  id: number;
  type: string;
  points?: number;
  correctOptionId?: string;
  correctOptionIds?: string[];
  matchingPairs?: Array<{ left: string; right: string }>;
  dragItems?: Array<{ id: string; text: string; targetId: string }>;
  statements?: Array<{ id: string; statement: string; isTrue: boolean }>;
}

const ADMIN_BOOTSTRAP_EMAIL = 'ahmadwibowo62@guru.sma.belajar.id';
const ALLOWED_DRIVE_HOSTS = new Set([
  'drive.google.com',
  'docs.google.com',
  'sheets.google.com',
  'slides.google.com',
]);

function loadFirebaseConfig(): FirebaseAppletConfig | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = fs.readFileSync(configPath, 'utf8');
    return JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    return null;
  }
}

async function verifyFirebaseIdToken(
  idToken: string,
  apiKey: string
): Promise<VerifiedFirebaseUser | null> {
  if (!idToken || !apiKey) return null;
  try {
    const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
      apiKey
    )}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
      }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user?.email || user.emailVerified !== true) {
      return null;
    }
    return {
      uid: user.localId,
      email: user.email,
      emailVerified: true,
      displayName: user.displayName || user.email.split('@')[0],
      isBootstrapAdmin: user.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase(),
    };
  } catch {
    return null;
  }
}

// Simple sliding-window rate limiter per IP for /api/* routes
const ipHits = new Map<string, { count: number; resetAt: number }>();

function apiRateLimiter(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  const key = req.ip || 'unknown';
  const entry = ipHits.get(key);
  if (!entry || now > entry.resetAt) {
    ipHits.set(key, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  if (entry.count >= 240) {
    res.status(429).json({
      error: 'Terlalu banyak permintaan ke API. Silakan tunggu beberapa detik.',
    });
    return;
  }
  entry.count += 1;
  next();
}

function parseDriveUrl(rawUrl: string) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || trimmed.length > 500) {
    return { valid: false as const, error: 'Tautan Google Drive wajib diisi (maks 500 karakter).' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false as const, error: 'Format URL tidak valid. Gunakan tautan https://drive.google.com/...' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false as const, error: 'Tautan wajib menggunakan protokol HTTPS.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_DRIVE_HOSTS.has(host)) {
    return {
      valid: false as const,
      error: 'Domain tidak diizinkan. Gunakan tautan resmi drive.google.com atau docs.google.com.',
    };
  }

  let fileId: string | null = null;
  const pathMatch = parsed.pathname.match(
    /\/(?:file\/d|document\/d|spreadsheets\/d|presentation\/d|d)\/([a-zA-Z0-9_\-]{10,120})/
  );
  if (pathMatch?.[1]) {
    fileId = pathMatch[1];
  } else {
    const queryId = parsed.searchParams.get('id');
    if (queryId && /^[a-zA-Z0-9_\-]{10,120}$/.test(queryId)) {
      fileId = queryId;
    }
  }

  let normalizedType = 'DRIVE';
  if (host === 'docs.google.com') {
    if (parsed.pathname.includes('/document/')) normalizedType = 'DOCX';
    else if (parsed.pathname.includes('/spreadsheets/')) normalizedType = 'XLSX';
    else if (parsed.pathname.includes('/presentation/')) normalizedType = 'PPTX';
    else normalizedType = 'PDF';
  }

  const previewUrl = fileId
    ? host === 'docs.google.com' && parsed.pathname.includes('/spreadsheets/')
      ? `https://docs.google.com/spreadsheets/d/${fileId}/preview`
      : host === 'docs.google.com' && parsed.pathname.includes('/presentation/')
      ? `https://docs.google.com/presentation/d/${fileId}/preview`
      : host === 'docs.google.com' && parsed.pathname.includes('/document/')
      ? `https://docs.google.com/document/d/${fileId}/preview`
      : `https://drive.google.com/file/d/${fileId}/preview`
    : parsed.toString();

  const downloadUrl = fileId
    ? `https://drive.google.com/uc?export=download&id=${fileId}`
    : parsed.toString();

  return {
    valid: true as const,
    fileId: fileId || undefined,
    previewUrl,
    downloadUrl,
    normalizedType,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', apiRateLimiter);

  const firebaseConfig = loadFirebaseConfig();

  const requireVerifiedUser = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token || !firebaseConfig?.apiKey) {
      res.status(401).json({
        error: 'Autentikasi akun Google terverifikasi diperlukan untuk endpoint ini.',
      });
      return;
    }
    const verified = await verifyFirebaseIdToken(token, firebaseConfig.apiKey);
    if (!verified) {
      res.status(401).json({ error: 'Token sesi Google tidak valid atau kedaluwarsa.' });
      return;
    }
    req.verifiedUser = verified;
    next();
  };

  // 1. Health & Database Readiness
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      school: 'SMKN 1 Sidayu Gresik',
      database: firebaseConfig ? 'Cloud Firestore Enterprise' : 'Belum terkonfigurasi',
      databaseId: firebaseConfig?.firestoreDatabaseId || '',
      capacityLabel: '1.000+ murid aktif serentak',
      apiReady: true,
      timestamp: new Date().toISOString(),
    });
  });

  // 2. Verify Firebase ID Token (Auth Check)
  app.post('/api/auth/verify', requireVerifiedUser, (req: AuthenticatedRequest, res: Response) => {
    res.json({
      verified: true,
      user: req.verifiedUser,
    });
  });

  // 3. Validate & Normalize Google Drive / Docs Links safely
  app.post('/api/drive/validate-link', (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    const result = parseDriveUrl(rawUrl);
    if (!result.valid) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  // 4. Server-side AKM CBT Scoring Endpoint
  app.post('/api/akm/grade', async (req: AuthenticatedRequest, res: Response) => {
    const questions = Array.isArray(req.body?.questions)
      ? (req.body.questions as AkmQuestionInput[]).slice(0, 100)
      : [];
    const answers =
      req.body?.answers && typeof req.body.answers === 'object'
        ? (req.body.answers as Record<string, unknown>)
        : {};

    if (questions.length === 0) {
      res.status(400).json({ error: 'Daftar soal tidak ditemukan.' });
      return;
    }

    let earnedPoints = 0;
    let totalPossible = 0;

    for (const q of questions) {
      const qPts = Math.max(1, Math.min(100, Number(q.points) || 20));
      totalPossible += qPts;
      const userAns = answers[String(q.id)];
      if (userAns === undefined || userAns === null) continue;

      if (q.type === 'pilihan_ganda') {
        if (userAns === q.correctOptionId) earnedPoints += qPts;
      } else if (q.type === 'pilihan_ganda_kompleks') {
        const correctSet = Array.isArray(q.correctOptionIds) ? q.correctOptionIds : [];
        const userSet = Array.isArray(userAns) ? (userAns as string[]) : [];
        if (
          correctSet.length > 0 &&
          correctSet.length === userSet.length &&
          correctSet.every((val) => userSet.includes(val))
        ) {
          earnedPoints += qPts;
        }
      } else if (q.type === 'menjodohkan' && Array.isArray(q.matchingPairs) && q.matchingPairs.length > 0) {
        const ansObj = typeof userAns === 'object' ? (userAns as Record<string, unknown>) : {};
        let correctMatches = 0;
        q.matchingPairs.forEach((pair, idx) => {
          if (ansObj[String(idx)] === pair.right) correctMatches += 1;
        });
        earnedPoints += (correctMatches / q.matchingPairs.length) * qPts;
      } else if (q.type === 'drag_drop' && Array.isArray(q.dragItems) && q.dragItems.length > 0) {
        const ansObj = typeof userAns === 'object' ? (userAns as Record<string, unknown>) : {};
        let correctTargets = 0;
        q.dragItems.forEach((item) => {
          if (ansObj[item.targetId] === item.text) correctTargets += 1;
        });
        earnedPoints += (correctTargets / q.dragItems.length) * qPts;
      } else if (q.type === 'benar_salah' && Array.isArray(q.statements) && q.statements.length > 0) {
        const ansObj = typeof userAns === 'object' ? (userAns as Record<string, unknown>) : {};
        let correctStmts = 0;
        q.statements.forEach((stmt) => {
          if (ansObj[stmt.id] === stmt.isTrue) correctStmts += 1;
        });
        earnedPoints += (correctStmts / q.statements.length) * qPts;
      }
    }

    const finalScore = Math.round((earnedPoints / (totalPossible || 1)) * 100);
    const statusLulus = finalScore >= 75 ? 'TUNTAS' : 'REMIDI';

    res.json({
      scoreEarned: Math.round(earnedPoints),
      totalPossible,
      finalScore,
      statusLulus,
      gradedAt: new Date().toISOString(),
    });
  });

  // 5. Authenticated System Architecture & Readiness Stats
  app.get('/api/stats', requireVerifiedUser, (req: AuthenticatedRequest, res: Response) => {
    res.json({
      user: req.verifiedUser,
      databaseEngine: 'Cloud Firestore Enterprise',
      databaseId: firebaseConfig?.firestoreDatabaseId || '',
      driveIntegration: 'Tautan Google Drive Tervalidasi HTTPS (PDF, Video, Docs, Sheets)',
      maxConcurrentUsers: '1.000+ murid serentak',
      uptimeSeconds: Math.round(process.uptime()),
      serverTime: new Date().toISOString(),
    });
  });

  // Serve Vite in dev or static build in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`LMS SMKN 1 Sidayu server berjalan di http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server LMS:', err);
  process.exit(1);
});
