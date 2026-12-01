import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/adminSecurity';
import { enforceBotAndRateLimit } from '@/lib/rateLimit';

const UNCATEGORIZED_REGEX = /^uncategori[sz]ed$/i;

export async function POST(req: NextRequest) {
  const rl = enforceBotAndRateLimit(req, 'admin_categories', 30, 60_000);
  if (rl) return rl;

  try {
    const { name, parent_id } = await req.json();
    const trimmed = String(name || '').trim();

    const auth = await verifyAdminRequest(req, {
      actionLabel: `Created category "${trimmed.slice(0, 50)}"`,
    });
    if (!auth.ok) return auth.response;

    if (!trimmed) {
      return NextResponse.json({ error: 'Category name is required' }, { status: 400 });
    }
    if (UNCATEGORIZED_REGEX.test(trimmed)) {
      return NextResponse.json(
        { error: '"Uncategorized" is reserved and cannot be created as a category' },
        { status: 400 }
      );
    }

    const catSlug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const { data, error } = await auth.supabaseAdmin
      .from('categories')
      .insert({
        name: trimmed,
        slug: catSlug,
        description: `Artisanal garments in the ${trimmed} category`,
        image_url:
          'https://images.unsplash.com/photo-1544816155-12df9643f363?w=800&auto=format&fit=crop&q=80',
        parent_id: parent_id || null,
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ category: data });
  } catch (err: any) {
    console.error('Admin create category error:', err);
    return NextResponse.json({ error: err.message || 'Failed to create category' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const rl = enforceBotAndRateLimit(req, 'admin_categories', 30, 60_000);
  if (rl) return rl;

  try {
    const body = await req.json();
    const auth = await verifyAdminRequest(req, {
      actionLabel: Array.isArray(body.orders)
        ? 'Reordered store categories'
        : `Renamed category to "${String(body.name || '').slice(0, 50)}"`,
    });
    if (!auth.ok) return auth.response;

    if (Array.isArray(body.orders)) {
      await Promise.all(
        body.orders.map((item: { id: string; display_order: number }) =>
          auth.supabaseAdmin
            .from('categories')
            .update({ display_order: item.display_order })
            .eq('id', item.id)
        )
      );
      return NextResponse.json({ success: true });
    }

    const id = String(body.id || '').trim();
    const trimmed = String(body.name || '').trim();
    if (!id || !trimmed) {
      return NextResponse.json({ error: 'Category id and name are required' }, { status: 400 });
    }
    if (UNCATEGORIZED_REGEX.test(trimmed)) {
      return NextResponse.json({ error: 'Cannot rename a category to "Uncategorized"' }, { status: 400 });
    }

    const newSlug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const { data, error } = await auth.supabaseAdmin
      .from('categories')
      .update({ name: trimmed, slug: newSlug })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ category: data });
  } catch (err: any) {
    console.error('Admin update category error:', err);
    return NextResponse.json({ error: err.message || 'Failed to update category' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const rl = enforceBotAndRateLimit(req, 'admin_categories', 20, 60_000);
  if (rl) return rl;

  try {
    const { id, name } = await req.json();
    const auth = await verifyAdminRequest(req, {
      actionLabel: `Deleted category "${String(name || id || '').slice(0, 50)}"`,
    });
    if (!auth.ok) return auth.response;

    if (!id && !name) {
      return NextResponse.json({ error: 'Category id or name is required' }, { status: 400 });
    }

    let query = auth.supabaseAdmin.from('categories').select('id, name');
    query = id ? query.eq('id', id) : query.eq('name', name);
    const { data: catData, error: findErr } = await query.maybeSingle();

    if (findErr) throw findErr;
    if (!catData) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    const { error: prodUpdateErr } = await auth.supabaseAdmin
      .from('products')
      .update({ category_id: null })
      .eq('category_id', catData.id);
    if (prodUpdateErr) throw prodUpdateErr;

    const { error: childUpdateErr } = await auth.supabaseAdmin
      .from('categories')
      .update({ parent_id: null })
      .eq('parent_id', catData.id);
    if (childUpdateErr) throw childUpdateErr;

    const { error: deleteErr } = await auth.supabaseAdmin
      .from('categories')
      .delete()
      .eq('id', catData.id);
    if (deleteErr) throw deleteErr;

    return NextResponse.json({ success: true, deletedId: catData.id, deletedName: catData.name });
  } catch (err: any) {
    console.error('Admin delete category error:', err);
    return NextResponse.json({ error: err.message || 'Failed to delete category' }, { status: 500 });
  }
}
