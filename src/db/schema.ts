import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const orgTypeEnum = pgEnum("org_type", ["customer", "platform"]);
export const userRoleEnum = pgEnum("user_role", ["admin", "customer"]);
export const hubTypeEnum = pgEnum("hub_type", ["origin_hub", "port", "metro"]);
export const bodyTypeEnum = pgEnum("body_type", ["open", "closed", "container"]);
export const vehicleStatusEnum = pgEnum("vehicle_status", [
  "available",
  "booked",
  "maintenance",
]);
export const quoteStatusEnum = pgEnum("quote_status", [
  "draft",
  "sent",
  "accepted",
  "expired",
]);
export const shipmentStatusEnum = pgEnum("shipment_status", [
  "booked",
  "dispatched",
  "in_transit",
  "delayed",
  "delivered",
  "cancelled",
]);
export const eventTypeEnum = pgEnum("event_type", [
  "booked",
  "picked_up",
  "checkpoint",
  "delay",
  "delivered",
]);
export const aiQueryTypeEnum = pgEnum("ai_query_type", [
  "assistant_chat",
  "analyst_sql",
  "shipment_extraction",
]);
export const aiQueryStatusEnum = pgEnum("ai_query_status", [
  "success",
  "refusal",
  "validation_failed",
  "error",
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
  (table) => [index("organizations_type_idx").on(table.type)],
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
    uniqueIndex("users_email_idx").on(table.email),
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
  (table) => [index("locations_name_idx").on(table.name)],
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
    uniqueIndex("routes_origin_destination_idx").on(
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
    index("vehicles_status_idx").on(table.status),
  ],
);

export const quotes = pgTable(
  "quotes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    routeId: uuid("route_id")
      .notNull()
      .references(() => routes.id),
    vehicleTypeId: uuid("vehicle_type_id")
      .notNull()
      .references(() => vehicleTypes.id),
    goodsCategoryId: uuid("goods_category_id")
      .notNull()
      .references(() => goodsCategories.id),
    weightKg: integer("weight_kg").notNull(),
    shipDate: date("ship_date").notNull(),
    breakdownJson: jsonb("breakdown_json").notNull(),
    totalInr: integer("total_inr").notNull(),
    status: quoteStatusEnum("status").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("quotes_org_id_idx").on(table.orgId),
    index("quotes_created_at_idx").on(table.createdAt),
  ],
);

export const shipments = pgTable(
  "shipments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trackingCode: text("tracking_code").notNull().unique(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    vehicleId: uuid("vehicle_id").references(() => vehicles.id),
    quoteId: uuid("quote_id").references(() => quotes.id),
    routeId: uuid("route_id")
      .notNull()
      .references(() => routes.id),
    goodsCategoryId: uuid("goods_category_id")
      .notNull()
      .references(() => goodsCategories.id),
    weightKg: integer("weight_kg").notNull(),
    status: shipmentStatusEnum("status").notNull().default("booked"),
    plannedPickupDate: date("planned_pickup_date").notNull(),
    plannedDeliveryDate: date("planned_delivery_date").notNull(),
    actualPickupAt: timestamp("actual_pickup_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  },
  (table) => [
    index("shipments_org_id_idx").on(table.orgId),
    index("shipments_vehicle_id_idx").on(table.vehicleId),
    index("shipments_tracking_code_idx").on(table.trackingCode),
    index("shipments_status_idx").on(table.status),
    index("shipments_planned_pickup_delivery_date_idx").on(
      table.plannedPickupDate,
      table.plannedDeliveryDate,
    ),
  ],
);

// create shipments and its events

export const shipmentEvents = pgTable(
  "shipment_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    shipmentId: uuid("shipment_id")
      .notNull()
      .references(() => shipments.id, { onDelete: "cascade" }),
    eventType: eventTypeEnum("event_type").notNull(),
    locationName: text("location_name").notNull(),
    delayHours: numeric("delay_hours", { precision: 4, scale: 1 })
      .notNull()
      .default("0"),
    notes: text("notes"),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("shipment_events_shipment_id_idx").on(table.shipmentId),
    index("shipment_events_org_id_idx").on(table.orgId),
  ],
);

export const audit_logs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorUserId: uuid("actor_user_id").references(() => users.id),
    action: text("action").notNull(),
    targetTable: text("target_table").notNull(),
    targetId: uuid("target_id"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("audit_logs_actor_user_id_idx").on(table.actorUserId)],
);

export const ai_query_logs = pgTable(
  "ai_query_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id),
    orgId: uuid("org_id").references(() => organizations.id),
    queryType: aiQueryTypeEnum("query_type").notNull(),
    prompt: text("prompt").notNull(),
    toolOrSqlUsed: text("tool_or_sql_used"),
    latencyMs: integer("latency_ms").notNull(),
    tokenCostEst: numeric("token_cost_est", { precision: 8, scale: 4 })
      .notNull()
      .default("0"),
    status: aiQueryStatusEnum("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ai_query_logs_org_id_idx").on(table.orgId),
    index("ai_query_logs_query_type_idx").on(table.queryType),
  ],
);
