import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL || process.env.PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY || process.env.PUBLIC_SUPABASE_ANON_KEY || '';
const supabaseServiceKey = import.meta.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// Public client for client-side and unprivileged server queries
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Admin client for secure server-side mutations (Loans, Users, Clearances)
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey || supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
});

const INTEGRAL_HMAC_SECRET = supabaseServiceKey || 'integral-unirow-hmac-secret-2026';

export interface IntegralSessionUser {
  username: string;
  nama: string;
  peran: 'Superadmin' | 'Aslab' | 'Mahasiswa' | string;
  npm?: string;
  iat?: number;
}

export function createIntegralSessionToken(user: IntegralSessionUser): string {
  const payload = Buffer.from(JSON.stringify({
    username: user.username,
    nama: user.nama,
    peran: user.peran,
    npm: user.npm || '',
    iat: Date.now()
  }), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', INTEGRAL_HMAC_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyIntegralSessionToken(token?: string | null): IntegralSessionUser | null {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', INTEGRAL_HMAC_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as IntegralSessionUser;
  } catch {
    return null;
  }
}

export function getAuthenticatedIntegralUser(request: Request, cookies?: any): IntegralSessionUser | null {
  const headerToken = request.headers.get('x-integral-token');
  const fromHeader = verifyIntegralSessionToken(headerToken);
  if (fromHeader) return fromHeader;

  const cookieToken = cookies?.get?.('integral_session')?.value;
  const fromCookie = verifyIntegralSessionToken(cookieToken);
  if (fromCookie) return fromCookie;

  return null;
}

export function requireStaffAuth(request: Request, cookies?: any): { authorized: boolean; user: IntegralSessionUser | null; response?: Response } {
  const user = getAuthenticatedIntegralUser(request, cookies);
  if (!user) {
    return {
      authorized: false,
      user: null,
      response: new Response(JSON.stringify({
        success: false,
        message: 'Akses ditolak: Sesi login tidak valid atau telah berakhir. Silakan login kembali.'
      }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      })
    };
  }
  const role = String(user.peran || '').toLowerCase();
  if (role !== 'superadmin' && role !== 'aslab' && role !== 'admin') {
    return {
      authorized: false,
      user,
      response: new Response(JSON.stringify({
        success: false,
        message: 'Akses ditolak: Hanya Superadmin atau Asisten Lab yang berwenang melakukan aksi ini.'
      }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' }
      })
    };
  }
  return { authorized: true, user };
}
