// Guest Types
export type Gender = 'female' | 'male'
export type Diet = 'eats_all' | 'vegetarian' | 'vegan'
export type GuestStatus = 'upcoming' | 'checked_in' | 'staying' | 'checking_out_today' | 'checked_out' | 'cancelled'
export type GuestType = 'volunteer' | 'resident' | 'retreat'
export type PaymentStatus = 'unpaid' | 'deposit_paid' | 'partially_paid' | 'paid' | 'refunded'
export type PaymentMethod = 'cash' | 'sinpe' | 'bank_transfer' | 'paypal' | 'stripe' | 'other'

export interface Guest {
  id: string
  name: string
  email: string
  whatsapp: string | null
  emergency_contact: string | null
  nationality: string | null
  gender: Gender
  age: number | null
  diet: Diet
  arrival_date: string
  departure_date: string
  check_in_time: string | null
  check_out_time: string | null
  room: string | null
  bed: string | null
  status: GuestStatus
  guest_type: GuestType
  check_in_completed: boolean
  release_accepted: boolean
  health_insurance_confirmed: boolean
  media_release_accepted: boolean
  orientation_completed: boolean
  notes: string | null
  nightly_rate: number | null
  guest_since: string | null
  created_at: string
  updated_at: string
  current_bed?: {
    id: string
    bed: {
      id: string
      name: string
      room: {
        id: string
        name: string
        building: {
          id: string
          name: string
        } | null
      }
    }
  }[]
}

export interface Payment {
  id: string
  guest_id: string
  total_amount: number
  price_per_night: number
  deposit_amount: number
  amount_paid: number
  balance_due: number
  currency: string
  status: PaymentStatus
  method: PaymentMethod | null
  payment_date: string | null
  proof_url: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

// Ingredient Types
export type IngredientType = 'staple' | 'protein' | 'vegetable' | 'fruit' | 'condiment' | 'dairy' | 'cleaning' | 'roots' | 'other'
export type Measurement = 'g' | 'ml' | 'unit' | 'tbsp'

export interface Ingredient {
  id: string
  name: string
  type: IngredientType
  measurement: Measurement
  add_to_shopping_list_per_person: number | null
  add_to_shopping_list_per_week: number | null
  items_in_stock: number | null
  created_at: string
  updated_at: string
}

// Recipe Types
export type MealType = 'breakfast' | 'brunch' | 'dinner'

export const MEAL_TYPES: MealType[] = ['breakfast', 'brunch', 'dinner']
export type RecipeType = 'salad' | 'sauce' | 'soup' | 'main' | 'side' | 'dessert'

export interface RecipeIngredient {
  id: string
  recipe_id: string
  ingredient_id: string
  amount: number
  measurement: Measurement
  created_at: string
  ingredient?: Ingredient
}

export interface Recipe {
  id: string
  name: string
  english_name: string | null
  description: string | null
  notes: string | null
  meal_type: MealType
  type: RecipeType | null
  suitable_for_vegetarian?: boolean
  suitable_for_vegan?: boolean
  is_breakfast?: boolean
  vegetarian_option_id?: string | null
  created_at: string
  updated_at: string
  recipe_ingredients?: RecipeIngredient[]
}

// Helper type for guest with payment
export interface GuestWithPayment {
  guest: Guest
  payment: Payment | null
}

// Building Types
export interface Building {
  id: string
  name: string
  description: string | null
  created_at: string
  updated_at: string
  rooms?: Room[]
}

// Room and Bed Types
export type RoomType = 'private' | 'double' | 'triple' | 'quad'

export interface Room {
  id: string
  building_id: string | null
  name: string
  description: string | null
  is_private: boolean
  room_type: RoomType
  nightly_rate: number
  is_bookable: boolean
  created_at: string
  updated_at: string
  beds?: Bed[]
  building?: Building
}

export interface Bed {
  id: string
  room_id: string
  name: string
  created_at: string
  updated_at: string
  room?: Room
  current_assignment?: GuestBed | null
}

export interface GuestBed {
  id: string
  guest_id: string
  bed_id: string
  assigned_at: string
  released_at: string | null
  is_active: boolean
  created_at: string
  guest?: Guest
  bed?: Bed
}

// Meal Planner Types
export type DayOfWeek = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'
export type RecipeRole = 'main' | 'side' | 'salad' | 'sauce' | 'protein' | 'base' | 'vegetarian_alternative' | 'vegan_alternative' | 'extra'
export type ServingTarget = 'everyone' | 'eats_all' | 'vegetarian' | 'vegan' | 'vegetarian_and_vegan' | 'custom'

export interface WeeklyMenuTemplate {
  id: string
  name: string
  description: string | null
  active: boolean
  created_at: string
  updated_at: string
  meals?: WeeklyMenuTemplateMeal[]
}

export interface WeeklyMenuTemplateMeal {
  id: string
  weekly_menu_template_id: string
  day_of_week: DayOfWeek
  meal_type: MealType
  prep_day_offset: number
  order_index: number
  notes: string | null
  created_at: string
  updated_at: string
  recipes?: WeeklyMenuTemplateMealRecipe[]
}

export interface WeeklyMenuTemplateMealRecipe {
  id: string
  template_meal_id: string
  recipe_id: string
  recipe_role: RecipeRole
  serving_target: ServingTarget
  order_index: number
  notes: string | null
  created_at: string
  updated_at: string
  recipe?: Recipe
}

// Weekly Meal Plan Types (actual calendar weeks)
export interface WeeklyMealPlan {
  id: string
  week_start_date: string
  template_id: string | null
  notes: string | null
  created_at: string
  updated_at: string
  template?: WeeklyMenuTemplate
  meals?: WeeklyMealPlanMeal[]
}

export interface WeeklyMealPlanMeal {
  id: string
  weekly_meal_plan_id?: string
  day_of_week: DayOfWeek
  meal_type: MealType
  meal_date: string | null
  headcount_eats_all: number
  headcount_vegetarian: number
  headcount_vegan: number
  prep_day_offset: number
  notes: string | null
  created_at: string
  updated_at: string
  recipes?: WeeklyMealPlanRecipe[]
}

export interface WeeklyMealPlanRecipe {
  id: string
  meal_plan_meal_id: string
  recipe_id: string
  recipe_role: RecipeRole
  serving_target: ServingTarget
  order_index: number
  notes: string | null
  created_at: string
  updated_at: string
  recipe?: Recipe
}

export interface DietHeadcount {
  eats_all: number
  vegetarian: number
  vegan: number
  total: number
}

// Daily meal planning (replaces weekly plans)
export interface DailyMenuTemplate {
  id: string
  name: string
  description: string | null
  active: boolean
  created_at: string
  updated_at: string
  meals?: DailyMenuTemplateMeal[]
}

export interface DailyMenuTemplateMeal {
  id: string
  daily_menu_template_id: string
  meal_type: MealType
  prep_day_offset: number
  order_index: number
  notes: string | null
  created_at: string
  updated_at: string
  recipes?: WeeklyMenuTemplateMealRecipe[]
}

export interface DailyMealPlan {
  id: string
  plan_date: string
  template_id: string | null
  notes: string | null
  created_at: string
  updated_at: string
  template?: Pick<DailyMenuTemplate, 'id' | 'name'> | null
  meals?: DailyMealPlanMeal[]
}

export interface DailyMealPlanMeal {
  id: string
  daily_meal_plan_id: string
  meal_date: string
  meal_type: MealType
  headcount_eats_all: number
  headcount_vegetarian: number
  headcount_vegan: number
  prep_day_offset: number
  notes: string | null
  created_at: string
  updated_at: string
  recipes?: WeeklyMealPlanRecipe[]
}

export interface DayMealHeadcounts {
  breakfast: DietHeadcount
  brunch: DietHeadcount
  dinner: DietHeadcount
  guests: number
}

// Rate Rule Types
export type RateApplicationType = 'resident' | 'volunteer' | 'retreat'
export type RateRoomType = 'quad' | 'double' | 'private' | 'any'

export interface RateRule {
  id: string
  name: string
  application_type: RateApplicationType
  room_type: RateRoomType
  base_nightly_rate: number
  currency: string
  is_active: boolean
  notes: string | null
  created_at: string
  updated_at: string
}

// Guest Bill Types
export type BillStatus = 'unpaid' | 'partially_paid' | 'paid'

export interface GuestBill {
  id: string
  guest_id: string
  description: string
  amount: number
  tax: number
  total: number
  amount_paid: number
  amount_due: number
  status: BillStatus
  payment_details: string | null
  due_date: string | null
  reservation_id?: string | null
  created_at: string
  updated_at: string
  guest?: Guest
}

export type RoomReservationStatus = 'confirmed' | 'cancelled'

export interface RoomReservation {
  id: string
  room_id: string
  arrival_date: string
  departure_date: string
  nightly_rate: number
  total_cost: number
  status: RoomReservationStatus
  notes: string | null
  created_at: string
  updated_at: string
  room: { id: string; name: string; room_type: RoomType; building: { id: string; name: string } | null } | null
  guests: Pick<Guest, 'id' | 'name' | 'email' | 'diet' | 'gender' | 'status'>[]
  items: RoomReservationItem[]
  bills: Pick<GuestBill, 'id' | 'guest_id' | 'total' | 'amount_due' | 'status'>[]
}

export type ReservationProductCategory = 'meal_plan' | 'activity_plan'
export type ReservationProductPriceUnit = 'per_night' | 'per_stay'

export interface ReservationProduct {
  id: string
  category: ReservationProductCategory
  code: string
  name: string
  english_name: string | null
  description: string | null
  default_price: number
  price_unit: ReservationProductPriceUnit
  is_active: boolean
  sort_order: number
}

export interface RoomReservationItem {
  id: string
  reservation_id: string
  guest_id: string
  product_id: string | null
  category: ReservationProductCategory
  name: string
  unit_price: number
  quantity: number
  total: number
  bill_id: string | null
}

// Scheduled Activity Types
export type ActivityType = 'surf' | 'sauna' | 'nature_walk' | 'community' | 'music' | 'workshop' | 'service' | 'other'
export type ActivityStatus = 'planned' | 'confirmed' | 'cancelled' | 'completed'

export interface ScheduledActivity {
  id: string
  title: string
  activity_type: ActivityType
  date: string
  start_time: string | null
  end_time: string | null
  location: string | null
  facilitator_user_id: string | null
  facilitator_name: string | null
  capacity: number | null
  status: ActivityStatus
  notes: string | null
  is_public: boolean
  guest_description: string | null
  what_to_bring: string | null
  safety_note: string | null
  signup_enabled: boolean
  image_url: string | null
  template_id: string | null
  created_at: string
  updated_at: string
}

export interface ActivityTemplate {
  id: string
  title: string
  activity_type: ActivityType
  default_start_time: string | null
  default_end_time: string | null
  default_location: string | null
  default_facilitator_name: string | null
  default_capacity: number | null
  description: string | null
  guest_description: string | null
  what_to_bring: string | null
  safety_note: string | null
  image_url: string | null
  is_public: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

// Shopping List Types
export interface ShoppingListCalculatedItem {
  ingredient_id: string
  name: string
  type: IngredientType
  measurement: Measurement
  recipe_amount: number
  per_person_amount: number
  weekly_amount: number
  total_needed: number
  items_in_stock: number
  final_amount_to_buy: number
  source_breakdown: {
    recipes: { name: string; amount: number }[]
    per_person_days: { date: string; people: number; amount: number }[]
    weekly: number
  }
}

export interface ShoppingListResult {
  items: ShoppingListCalculatedItem[]
  date_range: { start: string; end: string }
  weekly_meal_plan_id?: string
  generated_at: string
}

// Guidelines Types
export interface Guideline {
  id: number
  title: string
  description: string | null
  items: string[]
  display_order: number
  is_active: boolean
  category: string | null
  created_at: string
  updated_at: string
}

// Guest Price Modifier Types
export type AdjustmentType = 'percentage' | 'fixed_amount'

export interface GuestPriceModifier {
  id: string
  name: string
  min_nights: number
  max_nights: number | null
  adjustment_type: AdjustmentType
  adjustment_value: number
  is_active: boolean
  notes: string | null
  created_at: string
  updated_at: string
}

export interface IngredientShortageReport {
  id: string
  item_name: string
  reported_by: string | null
  notes: string | null
  is_resolved: boolean
  resolved_at: string | null
  created_at: string
}
