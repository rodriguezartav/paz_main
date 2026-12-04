-- Deleting a daily meal plan (template) now removes every calendar day created from it.
DO $$
DECLARE fk text;
BEGIN
  SELECT tc.constraint_name INTO fk
  FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu ON kcu.constraint_name = tc.constraint_name
  WHERE tc.table_schema = 'public' AND tc.table_name = 'daily_meal_plans'
    AND tc.constraint_type = 'FOREIGN KEY' AND kcu.column_name = 'template_id';
  IF fk IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.daily_meal_plans DROP CONSTRAINT %I', fk);
  END IF;
END $$;

ALTER TABLE public.daily_meal_plans
  ADD CONSTRAINT daily_meal_plans_template_id_fkey
  FOREIGN KEY (template_id) REFERENCES public.daily_menu_templates(id) ON DELETE CASCADE;
