import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/adminSecurity';

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req, { actionLabel: 'Checked server environment status' });
  if (!auth.ok) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404 });
  }
  return NextResponse.json({
    ok: true,
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    hasSmtp: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
    hasServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });
}
