export type FoodType = "generic" | "branded" | "recipe";
export type BaseUnit = "g" | "ml";

export type FoodRecord = {
  id: string;
  organization_id: string | null;
  category_id: string | null;
  brand_id: string | null;
  food_type: FoodType;
  name: string;
  description: string | null;
  base_unit: BaseUnit;
  calories: number;
  protein: number;
  carbohydrates: number;
  fats: number;
  fiber: number;
  sugar: number;
  sodium: number;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type FoodCategory = {
  id: string;
  organization_id: string | null;
  name: string;
  description: string | null;
  is_active: boolean;
};

export type FoodBrand = {
  id: string;
  organization_id: string | null;
  name: string;
  logo_url: string | null;
  is_active: boolean;
};

export type FoodPortion = {
  id: string;
  food_id: string;
  display_name: string;
  equivalent_quantity: number;
  equivalent_unit: BaseUnit;
  is_default: boolean;
};
