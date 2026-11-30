import {
  boolean,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const orgTypeEnum = pgEnum("org_type", ["customer", "platform"]);
const userRoleEnum = pgEnum("user_role", ["admin", "customer"]);
const hubTypeEnum = pgEnum("hub_type", ["origin_hub", "port", "metro"]);
const bodyTypeEnum = pgEnum("body_type", ["open", "closed", "container"]);
const vehicleStatusEnum = pgEnum("vehicle_status", [
  "available",
  "booked",
  "maintenance",
]);

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    type: orgTypeEnum("type").notNull().default("customer"),
    gstin: text("gstin"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("type_idx").on(table.type)],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    role: userRoleEnum("role").notNull().default("customer"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("users_org_id_idx").on(table.orgId),
    uniqueIndex("email_idx").on(table.email),
  ],
);

export const locations = pgTable(
  "locations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    district: text("district").notNull(),
    state: text("state").notNull(),
    hubType: hubTypeEnum("hub_type").notNull(),
    lat: numeric("lat", { precision: 9, scale: 6 }).notNull(),
    lng: numeric("lng", { precision: 9, scale: 6 }).notNull(),
  },
  (table) => [index("name_idx").on(table.name)],
);

export const routes = pgTable(
  "routes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    originId: uuid("origin_id")
      .notNull()
      .references(() => locations.id),
    destinationId: uuid("destination_id")
      .notNull()
      .references(() => locations.id),
    distanceKm: integer("distance_km").notNull(),
    estHours: numeric("est_hours", { precision: 4, scale: 1 }).notNull(),
    tollEstimateInr: integer("toll_estimate_inr").notNull().default(0),
  },
  (table) => [
    uniqueIndex("origin_destination_idx").on(
      table.originId,
      table.destinationId,
    ),
  ],
);

export const vehicleTypes = pgTable("vehicle_types", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  bodyType: bodyTypeEnum("body_type").notNull(),
  maxPayloadKg: integer("max_payload_kg").notNull(),
  baseRatePerKm: integer("base_rate_per_km").notNull(),
  minChargeInr: integer("min_charge_inr").notNull(),
});

export const goodsCategories = pgTable("goods_categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  isHazmat: boolean("is_hazmat").notNull().default(false),
  handlingSurchargePct: integer("handling_surcharge_pct").notNull().default(0),
});

export const vehicles = pgTable(
  "vehicles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    registrationNo: text("registration_no").notNull().unique(),
    vehicleTypeId: uuid("vehicle_type_id")
      .notNull()
      .references(() => vehicleTypes.id),
    homeLocationId: uuid("home_location_id")
      .notNull()
      .references(() => locations.id),
    currentLocationId: uuid("current_location_id").references(
      () => locations.id,
    ),
    status: vehicleStatusEnum("status").notNull().default("available"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("vehicle_type_idx").on(table.vehicleTypeId),
    index("status_idx").on(table.status),
  ],
);
