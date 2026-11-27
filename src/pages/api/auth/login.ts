import type { APIRoute } from 'astro';
import crypto from 'crypto';
import { supabaseAdmin, createIntegralSessionToken } from '@/lib/supabase';

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

// SHA-256 hashes for default staff accounts (no plaintext passwords stored in source code)
const ADMIN_HASHES = new Set([
  '05fc565928fd02035fc40b1b6a37d7b2bbdc223e2e812188b50072df0b92dd45',
  '79f0441c3b8f6cedad861c9fe892d1e67cfcbe45e58ab2257c8c170f494549d8',
  '25cc2b9a5796e2c2653b31135e67fd637fa9ff4025b211a8f5e0c874a66a69eb'
]);
const ASLAB_HASHES = new Set([
  '335e1997658dfddc4fdfff420f80a17dae2fc67557d79f4e08d3658571dcdbe4',
  '121d47e95a35198229d47c187d76810d5d40bf52950026a9c87a98cb72009260'
]);

function setAuthCookies(cookies: any, user: any) {
  const token = createIntegralSessionToken(user);
  const cookieOpts = {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    maxAge: 60 * 60 * 24 * 7
  };
  cookies.set('integral_session', token, cookieOpts);
  cookies.set('integral_user', JSON.stringify(user), cookieOpts);
  return token;
}

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const { username, password } = await request.json();

    if (!username || !password) {
      return new Response(JSON.stringify({ success: false, message: 'Username dan kata sandi wajib diisi' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const u = String(username).trim();
    const p = String(password).trim();
    const pHash = sha256Hex(p);

    const uLower = u.toLowerCase();

    // 1. Cek di tabel users Supabase (case-insensitive & mendukung alias 'admin' <-> 'Administrator')
    const { data: dbUsers } = await supabaseAdmin
      .from('users')
      .select('username, password_hash, nama_lengkap, role, status');

    const dbUser = (dbUsers || []).find((row: any) => {
      if (!row.username) return false;
      const rUser = String(row.username).trim().toLowerCase();
      if (rUser === uLower) return true;
      if ((uLower === 'admin' || uLower === 'administrator') && (rUser === 'admin' || rUser === 'administrator')) {
        return true;
      }
      return false;
    });

    if (dbUser && (dbUser.password_hash === pHash || dbUser.password_hash === p)) {
      const rawName = dbUser.nama_lengkap ? String(dbUser.nama_lengkap).trim() : '';
      const displayName = (dbUser.role === 'Superadmin' && (!rawName || rawName.toLowerCase() === 'admin'))
        ? 'Mochammad Luqman Firdaus'
        : (rawName || dbUser.username);
      const user = { username: dbUser.username, nama: displayName, peran: dbUser.role || 'Superadmin' };
      const token = setAuthCookies(cookies, user);
      return new Response(JSON.stringify({ success: true, token, user }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // 2. Fallback Akun Admin Utama (verifikasi via SHA-256 hash)
    if ((uLower === 'admin' || uLower === 'administrator') && ADMIN_HASHES.has(pHash)) {
      const user = { username: 'admin', nama: 'Mochammad Luqman Firdaus', peran: 'Superadmin' };
      const token = setAuthCookies(cookies, user);
      return new Response(JSON.stringify({ success: true, token, user }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // 3. Fallback Akun Aslab Iela (verifikasi via SHA-256 hash)
    if (uLower === 'iela' && ASLAB_HASHES.has(pHash)) {
      const user = { username: 'iela', nama: 'Iela (Asisten Lab)', peran: 'Aslab' };
      const token = setAuthCookies(cookies, user);
      return new Response(JSON.stringify({ success: true, token, user }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // 4. Autentikasi Mahasiswa berbasis NPM (dari tabel students)
    const { data: student } = await supabaseAdmin
      .from('students')
      .select('*')
      .eq('npm', u)
      .single();

    if (student) {
      const last4 = student.npm.slice(-4);
      const stuPassHash = student.password_hash ? String(student.password_hash).trim() : '';
      const isStudentValid = stuPassHash
        ? (stuPassHash === pHash || stuPassHash === p)
        : (p === student.npm || p === last4 || pHash === '79f0441c3b8f6cedad861c9fe892d1e67cfcbe45e58ab2257c8c170f494549d8');

      if (isStudentValid) {
        const user = {
          username: student.npm,
          nama: student.nama,
          npm: student.npm,
          angkatan: String(student.angkatan || '2023').replace(/\.0$/, ''),
          status: student.status,
          email: student.email || '-',
          noHp: student.no_hp || '-',
          peran: 'Mahasiswa'
        };
        const token = setAuthCookies(cookies, user);
        return new Response(JSON.stringify({ success: true, token, user }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    }

    return new Response(JSON.stringify({ success: false, message: 'Username atau kata sandi tidak cocok!' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ success: false, message: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
