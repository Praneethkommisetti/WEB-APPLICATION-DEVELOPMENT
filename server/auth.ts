import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

let cachedProjectId = '';

export function getFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID?.trim()) {
    return process.env.FIREBASE_PROJECT_ID.trim();
  }
  if (cachedProjectId) return cachedProjectId;

  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(moduleDir, '../firebase-applet-config.json'),
    path.resolve(moduleDir, '../../firebase-applet-config.json'),
  ];

  for (const configPath of candidates) {
    try {
      if (fs.existsSync(configPath)) {
        const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        if (typeof raw.projectId === 'string' && raw.projectId) {
          cachedProjectId = raw.projectId;
          return cachedProjectId;
        }
      }
    } catch {
      // ignore read failure and try next candidate
    }
  }
  return '';
}

const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

export interface VerifiedUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
}

export interface AuthedRequest extends Request {
  user?: VerifiedUser;
}

export async function verifyFirebaseBearerToken(authHeader?: string): Promise<VerifiedUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  const projectId = getFirebaseProjectId();
  if (!projectId) return null;

  const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
  });

  if (typeof payload.sub !== 'string' || !payload.sub) return null;

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    emailVerified: payload.email_verified === true,
    name: typeof payload.name === 'string' ? payload.name : undefined,
  };
}

/**
 * Attaches verified user info when a valid Firebase Bearer token is sent.
 * Rejects malformed/forged tokens with 401.
 */
export function optionalAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header) {
    next();
    return;
  }
  verifyFirebaseBearerToken(header)
    .then((user) => {
      if (!user) {
        res.status(401).json({ error: 'Invalid authentication token. Please sign in again.' });
        return;
      }
      req.user = user;
      next();
    })
    .catch(() => {
      res.status(401).json({ error: 'Your session token expired or is invalid. Please sign in again.' });
    });
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header) {
    res.status(401).json({ error: 'Please sign in to access this feature.' });
    return;
  }
  verifyFirebaseBearerToken(header)
    .then((user) => {
      if (!user) {
        res.status(401).json({ error: 'Invalid authentication token.' });
        return;
      }
      req.user = user;
      next();
    })
    .catch(() => {
      res.status(401).json({ error: 'Your session token expired or is invalid. Please sign in again.' });
    });
}

export function isAdminEmail(email?: string, emailVerified?: boolean): boolean {
  if (!email || !emailVerified) return false;
  const raw = process.env.ADMIN_EMAILS || '';
  const allowed = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.toLowerCase());
}
