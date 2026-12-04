-- Links a recipe to the recipe served to vegetarians in its place.
ALTER TABLE public.recipes
  ADD COLUMN IF NOT EXISTS vegetarian_option_id uuid REFERENCES public.recipes(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recipes_vegetarian_option_not_self') THEN
    ALTER TABLE public.recipes
      ADD CONSTRAINT recipes_vegetarian_option_not_self
      CHECK (vegetarian_option_id IS NULL OR vegetarian_option_id <> id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS recipes_vegetarian_option_id_idx ON public.recipes (vegetarian_option_id);
