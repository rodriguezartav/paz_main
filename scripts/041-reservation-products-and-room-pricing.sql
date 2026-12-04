-- Rooms get a nightly price and a bookable flag.
ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS nightly_rate numeric(10, 2) NOT NULL DEFAULT 0 CHECK (nightly_rate >= 0),
  ADD COLUMN IF NOT EXISTS is_bookable boolean NOT NULL DEFAULT true;

-- Billable products that can be added to a reservation: meal plans and guided activity plans.
CREATE TABLE IF NOT EXISTS public.reservation_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category IN ('meal_plan', 'activity_plan')),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  default_price numeric(10, 2) NOT NULL DEFAULT 0 CHECK (default_price >= 0),
  price_unit text NOT NULL DEFAULT 'per_night' CHECK (price_unit IN ('per_night', 'per_stay')),
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.reservation_products (category, code, name, description, sort_order) VALUES
  ('meal_plan', 'full_board', 'Full board', 'Breakfast, lunch and dinner', 1),
  ('meal_plan', 'half_board', 'Half board', 'Breakfast and dinner', 2),
  ('meal_plan', 'breakfast', 'Breakfast only', 'Breakfast each morning', 3),
  ('activity_plan', 'surf', 'Surf', 'Guided surf plan', 1),
  ('activity_plan', 'wellness', 'Wellness', 'Guided wellness plan', 2),
  ('activity_plan', 'surf_wellness', 'Surf + Wellness', 'Guided surf and wellness plan', 3)
ON CONFLICT (code) DO NOTHING;

-- A product added to a reservation for one guest. The price is copied (and can be
-- overridden) at the moment it's added, and each item creates a bill on that guest.
CREATE TABLE IF NOT EXISTS public.room_reservation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id uuid NOT NULL REFERENCES public.room_reservations(id) ON DELETE CASCADE,
  guest_id uuid NOT NULL REFERENCES public.guests(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.reservation_products(id) ON DELETE SET NULL,
  category text NOT NULL CHECK (category IN ('meal_plan', 'activity_plan')),
  name text NOT NULL,
  unit_price numeric(10, 2) NOT NULL CHECK (unit_price >= 0),
  quantity int NOT NULL CHECK (quantity > 0),
  total numeric(10, 2) NOT NULL CHECK (total >= 0),
  bill_id uuid REFERENCES public.guest_bills(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS room_reservation_items_reservation_idx ON public.room_reservation_items (reservation_id);
CREATE INDEX IF NOT EXISTS room_reservation_items_guest_idx ON public.room_reservation_items (guest_id);

-- Replaced by products; both tables were empty.
DROP TABLE IF EXISTS public.room_reservation_meal_plans;
DROP TABLE IF EXISTS public.room_reservation_activities;
