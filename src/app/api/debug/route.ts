import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/adminSecurity';

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req, { actionLabel: 'Checked debug health endpoint' });
  if (!auth.ok) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, admin: auth.user.email }, { status: 200 });
}
