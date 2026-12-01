import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const UNCATEGORIZED_REGEX = /^uncategori[sz]ed$/i;

function getSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Missing Supabase admin environment variables');
  }
  return createClient(supabaseUrl, supabaseServiceKey);
}

async function verifyAdmin(req: NextRequest, supabaseAdmin: any) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }

  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }

  const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !user) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'admin') {
    return { error: NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 }) };
  }

  return { user };
}

export async function POST(req: NextRequest) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const auth = await verifyAdmin(req, supabaseAdmin);
    if (auth.error) return auth.error;

    const { name, parent_id } = await req.json();
    const trimmed = String(name || '').trim();

    if (!trimmed) {
      return NextResponse.json({ error: 'Category name is required' }, { status: 400 });
    }
    if (UNCATEGORIZED_REGEX.test(trimmed)) {
      return NextResponse.json({ error: '"Uncategorized" is reserved and cannot be created as a category' }, { status: 400 });
    }

    const catSlug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const { data, error } = await supabaseAdmin
      .from('categories')
      .insert({
        name: trimmed,
        slug: catSlug,
        description: `Artisanal garments in the ${trimmed} category`,
        image_url: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=800&auto=format&fit=crop&q=80',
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
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const auth = await verifyAdmin(req, supabaseAdmin);
    if (auth.error) return auth.error;

    const body = await req.json();

    // Batch reorder
    if (Array.isArray(body.orders)) {
      await Promise.all(
        body.orders.map((item: { id: string; display_order: number }) =>
          supabaseAdmin
            .from('categories')
            .update({ display_order: item.display_order })
            .eq('id', item.id)
        )
      );
      return NextResponse.json({ success: true });
    }

    // Rename single category
    const id = String(body.id || '').trim();
    const trimmed = String(body.name || '').trim();
    if (!id || !trimmed) {
      return NextResponse.json({ error: 'Category id and name are required' }, { status: 400 });
    }
    if (UNCATEGORIZED_REGEX.test(trimmed)) {
      return NextResponse.json({ error: 'Cannot rename a category to "Uncategorized"' }, { status: 400 });
    }

    const newSlug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const { data, error } = await supabaseAdmin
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
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const auth = await verifyAdmin(req, supabaseAdmin);
    if (auth.error) return auth.error;

    const { id, name } = await req.json();
    if (!id && !name) {
      return NextResponse.json({ error: 'Category id or name is required' }, { status: 400 });
    }

    let query = supabaseAdmin.from('categories').select('id, name');
    query = id ? query.eq('id', id) : query.eq('name', name);
    const { data: catData, error: findErr } = await query.maybeSingle();

    if (findErr) throw findErr;
    if (!catData) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    // 1. Unlink products assigned to this category
    const { error: prodUpdateErr } = await supabaseAdmin
      .from('products')
      .update({ category_id: null })
      .eq('category_id', catData.id);
    if (prodUpdateErr) throw prodUpdateErr;

    // 2. Unlink subcategories pointing to this category as parent
    const { error: childUpdateErr } = await supabaseAdmin
      .from('categories')
      .update({ parent_id: null })
      .eq('parent_id', catData.id);
    if (childUpdateErr) throw childUpdateErr;

    // 3. Delete the category row
    const { error: deleteErr } = await supabaseAdmin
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
