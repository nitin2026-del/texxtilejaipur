-- Ensure Admins have full RLS permissions on categories and remove any reserved "Uncategorized" category rows

DROP POLICY IF EXISTS "Admins have full access to categories" ON public.categories;
CREATE POLICY "Admins have full access to categories" ON public.categories FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

UPDATE public.products
SET category_id = NULL
WHERE category_id IN (
  SELECT id FROM public.categories WHERE LOWER(TRIM(name)) IN ('uncategorized', 'uncategorised')
);

DELETE FROM public.categories
WHERE LOWER(TRIM(name)) IN ('uncategorized', 'uncategorised');
