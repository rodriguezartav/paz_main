-- Room reservations: a room booked for a date range, shared by one or more
-- guests, with meal plans and activities attached. Each guest gets their own
-- bill; the room cost is split between the guests when the reservation is made.

CREATE TABLE IF NOT EXISTS public.room_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  arrival_date date NOT NULL,
  departure_date date NOT NULL,
  nightly_rate numeric(10, 2) NOT NULL DEFAULT 0 CHECK (nightly_rate >= 0),
  total_cost numeric(10, 2) NOT NULL DEFAULT 0 CHECK (total_cost >= 0),
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT room_reservations_dates_check CHECK (departure_date > arrival_date)
);

CREATE INDEX IF NOT EXISTS room_reservations_room_dates_idx
  ON public.room_reservations (room_id, arrival_date, departure_date);

CREATE TABLE IF NOT EXISTS public.room_reservation_guests (
  reservation_id uuid NOT NULL REFERENCES public.room_reservations(id) ON DELETE CASCADE,
  guest_id uuid NOT NULL REFERENCES public.guests(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (reservation_id, guest_id)
);

CREATE INDEX IF NOT EXISTS room_reservation_guests_guest_idx
  ON public.room_reservation_guests (guest_id);

CREATE TABLE IF NOT EXISTS public.room_reservation_meal_plans (
  reservation_id uuid NOT NULL REFERENCES public.room_reservations(id) ON DELETE CASCADE,
  daily_menu_template_id uuid NOT NULL REFERENCES public.daily_menu_templates(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (reservation_id, daily_menu_template_id)
);

CREATE TABLE IF NOT EXISTS public.room_reservation_activities (
  reservation_id uuid NOT NULL REFERENCES public.room_reservations(id) ON DELETE CASCADE,
  activity_id uuid NOT NULL REFERENCES public.scheduled_activities(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (reservation_id, activity_id)
);

ALTER TABLE public.guest_bills
  ADD COLUMN IF NOT EXISTS reservation_id uuid REFERENCES public.room_reservations(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS guest_bills_reservation_idx ON public.guest_bills (reservation_id);
