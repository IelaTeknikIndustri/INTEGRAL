import type { APIRoute } from 'astro';
import { supabaseAdmin, requireStaffAuth } from '@/lib/supabase';

function sanitizeTemplateHtml(rawHtml: string): string {
  return String(rawHtml || '')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');
}

export const GET: APIRoute = async () => {
  try {
    const { data } = await supabaseAdmin
      .from('configs')
      .select('value')
      .eq('key', 'TEMPLATE_SURAT_BEBAS')
      .single();

    return new Response(JSON.stringify({
      success: true,
      template: data?.value ? sanitizeTemplateHtml(data.value) : null
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ success: false, message: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const auth = requireStaffAuth(request, cookies);
  if (!auth.authorized) return auth.response!;
  try {
    const { template } = await request.json();

    if (!template) {
      return new Response(JSON.stringify({ success: false, message: 'Template tidak boleh kosong' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const cleanTemplate = sanitizeTemplateHtml(template);

    const { error } = await supabaseAdmin
      .from('configs')
      .upsert({
        key: 'TEMPLATE_SURAT_BEBAS',
        value: cleanTemplate
      });

    if (error) throw error;

    return new Response(JSON.stringify({
      success: true,
      message: 'Template surat bebas pustaka berhasil disimpan secara aman di basis data!'
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ success: false, message: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
