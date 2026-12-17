import { randomUUID } from "node:crypto";
import { inArray, sql } from "drizzle-orm";
import { db, pool } from "./index";

import {
  goodsCategories,
  locations,
  organizations,
  quotes,
  routes,
  shipmentEvents,
  shipments,
  users,
  vehicles,
  vehicleTypes,
} from "./schema";
import { chunkArray, createRng, pickRandom, randInt } from "./seed-utils";

export async function main() {
  try {
    const rng = createRng(20261127);
    // randInt(rng, min, max);
    // pickRandom(rng, arr);

    await db.transaction(async (tx) => {
      await tx.execute(
        sql.raw(
          `TRUNCATE TABLE "users", "locations", "routes", "vehicle_types", "vehicles", "organizations", "goods_categories", "quotes", "shipments", "shipment_events", "audit_logs", "ai_query_logs" CASCADE;`,
        ),
      );
      const seededLocations = await tx
        .insert(locations)
        .values([
          {
            name: "Tirunelveli",
            district: "Tirunelveli",
            state: "Tamil Nadu",
            hubType: "origin_hub",
            lat: "8.713945",
            lng: "77.7564",
          },
          {
            name: "Tuticorin (Thoothukudi)",
            district: "Thoothukudi",
            state: "Tamil Nadu",
            hubType: "port",
            lat: "8.7642",
            lng: "78.1348",
          },
          {
            name: "Sivakasi",
            district: "Virudhunagar",
            state: "Tamil Nadu",
            hubType: "origin_hub",
            lat: "9.4515",
            lng: "77.9574",
          },
          {
            name: "Madurai",
            district: "Madurai",
            state: "Tamil Nadu",
            hubType: "metro",
            lat: "9.9252",
            lng: "78.1200",
          },
          {
            name: "Coimbatore",
            district: "Coimbatore",
            state: "Tamil Nadu",
            hubType: "metro",
            lat: "10.9969",
            lng: "77.0451",
          },
          {
            name: "Chennai",
            district: "Chennai",
            state: "Tamil Nadu",
            hubType: "metro",
            lat: "13.0827",
            lng: "80.2707",
          },
          {
            name: "Bengaluru",
            district: "Bengaluru Urban",
            state: "Karnataka",
            hubType: "metro",
            lat: "12.9716",
            lng: "77.5946",
          },
          {
            name: "Kochi",
            district: "Ernakulam",
            state: "Kerala",
            hubType: "port",
            lat: "9.9312",
            lng: "76.2673",
          },
        ])
        .returning({ id: locations.id, name: locations.name });

      const locationIds = new Map(
        seededLocations.map(({ name, id }) => [name, id] as const),
      );
      const routeAssumptions = [
        {
          origin: "Sivakasi",
          destination: "Chennai",
          distanceKm: 540,
          estHours: "11",
          tollEstimateInr: 1450,
        },
        {
          origin: "Sivakasi",
          destination: "Bengaluru",
          distanceKm: 470,
          estHours: "10",
          tollEstimateInr: 1250,
        },
        {
          origin: "Sivakasi",
          destination: "Madurai",
          distanceKm: 80,
          estHours: "2",
          tollEstimateInr: 100,
        },
        {
          origin: "Sivakasi",
          destination: "Coimbatore",
          distanceKm: 225,
          estHours: "5",
          tollEstimateInr: 500,
        },
        {
          origin: "Sivakasi",
          destination: "Kochi",
          distanceKm: 320,
          estHours: "7.5",
          tollEstimateInr: 700,
        },
        {
          origin: "Tuticorin (Thoothukudi)",
          destination: "Chennai",
          distanceKm: 600,
          estHours: "12.5",
          tollEstimateInr: 1600,
        },
        {
          origin: "Tuticorin (Thoothukudi)",
          destination: "Coimbatore",
          distanceKm: 380,
          estHours: "8",
          tollEstimateInr: 950,
        },
        {
          origin: "Tuticorin (Thoothukudi)",
          destination: "Kochi",
          distanceKm: 330,
          estHours: "7.5",
          tollEstimateInr: 750,
        },
        {
          origin: "Tuticorin (Thoothukudi)",
          destination: "Madurai",
          distanceKm: 150,
          estHours: "3.5",
          tollEstimateInr: 300,
        },
        {
          origin: "Tuticorin (Thoothukudi)",
          destination: "Bengaluru",
          distanceKm: 590,
          estHours: "12",
          tollEstimateInr: 1500,
        },
        {
          origin: "Tirunelveli",
          destination: "Chennai",
          distanceKm: 620,
          estHours: "13",
          tollEstimateInr: 1650,
        },
        {
          origin: "Tirunelveli",
          destination: "Madurai",
          distanceKm: 160,
          estHours: "3.5",
          tollEstimateInr: 350,
        },
        {
          origin: "Tirunelveli",
          destination: "Bengaluru",
          distanceKm: 610,
          estHours: "12.5",
          tollEstimateInr: 1550,
        },
        {
          origin: "Tirunelveli",
          destination: "Kochi",
          distanceKm: 300,
          estHours: "7",
          tollEstimateInr: 700,
        },
        {
          origin: "Tirunelveli",
          destination: "Coimbatore",
          distanceKm: 330,
          estHours: "7",
          tollEstimateInr: 800,
        },
      ] as const;

      const getLocationId = (name: string): string => {
        const id = locationIds.get(name);
        if (!id) {
          throw new Error(`Missing seeded location: ${name}`);
        }
        return id;
      };

      // Estimates are approximate one-way road-freight figures; reverse routes reuse them.
      const routeRows = routeAssumptions.flatMap(
        ({ origin, destination, ...assumptions }) => {
          const originId = getLocationId(origin);
          const destinationId = getLocationId(destination);
          return [
            { originId, destinationId, ...assumptions },
            {
              originId: destinationId,
              destinationId: originId,
              ...assumptions,
            },
          ];
        },
      );

      const routeResults = await tx.insert(routes).values(routeRows).returning({
        id: routes.id,
        originId: routes.originId,
        destinationId: routes.destinationId,
        distanceKm: routes.distanceKm,
        estHours: routes.estHours,
        tollEstimateInr: routes.tollEstimateInr,
      });

      const vehicleTypeRows = await tx
        .insert(vehicleTypes)
        .values([
          {
            name: "14ft",
            bodyType: "closed",
            maxPayloadKg: 3500,
            baseRatePerKm: 28,
            minChargeInr: 4500,
          },
          {
            name: "17ft",
            bodyType: "closed",
            maxPayloadKg: 5000,
            baseRatePerKm: 32,
            minChargeInr: 5500,
          },
          {
            name: "19ft",
            bodyType: "closed",
            maxPayloadKg: 7000,
            baseRatePerKm: 36,
            minChargeInr: 6500,
          },
          {
            name: "22ft",
            bodyType: "closed",
            maxPayloadKg: 9000,
            baseRatePerKm: 42,
            minChargeInr: 8000,
          },
          {
            name: "32ft_sxl",
            bodyType: "open",
            maxPayloadKg: 7500,
            baseRatePerKm: 45,
            minChargeInr: 9500,
          },
          {
            name: "32ft_mxl",
            bodyType: "open",
            maxPayloadKg: 15000,
            baseRatePerKm: 55,
            minChargeInr: 12000,
          },
          {
            name: "40ft_container",
            bodyType: "container",
            maxPayloadKg: 24000,
            baseRatePerKm: 68,
            minChargeInr: 16000,
          },
        ])
        .returning({
          id: vehicleTypes.id,
          name: vehicleTypes.name,
          bodyType: vehicleTypes.bodyType,
          maxPayloadKg: vehicleTypes.maxPayloadKg,
          baseRatePerKm: vehicleTypes.baseRatePerKm,
          minChargeInr: vehicleTypes.minChargeInr,
        });

      const vehicleTypeIdMap = new Map(
        vehicleTypeRows.map(({ name, id }) => [name, id] as const),
      );
      const vehicleTypeByName = new Map(
        vehicleTypeRows.map((vehicleType) => [vehicleType.name, vehicleType]),
      );
      // console.log("Seeded vehicle types:", vehicleTypeIdMap);

      const goodsCategoryRows = await tx
        .insert(goodsCategories)
        .values([
          {
            name: "general",
            isHazmat: false,
            handlingSurchargePct: 0,
          },
          {
            name: "textiles",
            isHazmat: false,
            handlingSurchargePct: 0,
          },
          {
            name: "agro",
            isHazmat: false,
            handlingSurchargePct: 0,
          },
          {
            name: "chemicals",
            isHazmat: true,
            handlingSurchargePct: 20,
          },
          {
            name: "fireworks",
            isHazmat: true,
            handlingSurchargePct: 20,
          },
          {
            name: "containerized",
            isHazmat: false,
            handlingSurchargePct: 0,
          },
        ])
        .returning({
          id: goodsCategories.id,
          name: goodsCategories.name,
          handlingSurchargePct: goodsCategories.handlingSurchargePct,
        });

      const goodsCategoryIdMap = new Map(
        goodsCategoryRows.map(({ name, id }) => [name, id] as const),
      );
      const goodsCategoryByName = new Map(
        goodsCategoryRows.map((category) => [category.name, category]),
      );
      // console.log("Seeded goods categories:", goodsCategoryIdMap);

      const customerOrganizationRows = await tx
        .insert(organizations)
        .values([
          {
            name: "Sivakasi Sparkler Works",
            type: "customer",
            gstin: "33AAACS1234A1Z5",
          },
          {
            name: "Pearl City Marine Exports",
            type: "customer",
            gstin: "33AAAPM1234B1Z8",
          },
          {
            name: "Nellai Cotton Mills",
            type: "customer",
            gstin: "33AAANC1234C1Z2",
          },
          {
            name: "Coimbatore Pump Industries",
            type: "customer",
            gstin: "33AAACP1234D1Z9",
          },
          {
            name: "Madurai Jasmine Agro Products",
            type: "customer",
            gstin: "33AAAMJ1234E1Z4",
          },
          {
            name: "Tuticorin Salt & Shipping",
            type: "customer",
            gstin: "33AAATS1234F1Z7",
          },
          {
            name: "Trichy Precision Engineering",
            type: "customer",
            gstin: "33AAATP1234G1Z3",
          },
          {
            name: "Erode Textile Traders",
            type: "customer",
            gstin: "33AAAET1234H1Z6",
          },
          {
            name: "Salem Steel Fabricators",
            type: "customer",
            gstin: "33AAASS1234J1Z1",
          },
          {
            name: "Kanyakumari Seafood Processors",
            type: "customer",
            gstin: "33AAAKS1234K1Z4",
          },
          {
            name: "Kochi Spice Exporters",
            type: "customer",
            gstin: "32AAAKS1234L1Z7",
          },
          {
            name: "Calicut Coconut Products",
            type: "customer",
            gstin: "32AAACP1234M1Z2",
          },
          {
            name: "Alappuzha Coir Industries",
            type: "customer",
            gstin: "32AAAAC1234N1Z8",
          },
          {
            name: "Mysuru Silk Handicrafts",
            type: "customer",
            gstin: "29AAAMS1234P1Z5",
          },
          {
            name: "Mangalore Fisheries",
            type: "customer",
            gstin: "29AAAMF1234Q1Z9",
          },
          {
            name: "Bangalore Tech Components",
            type: "customer",
            gstin: "29AAABT1234R1Z3",
          },
          {
            name: "Vijayawada Agro Foods",
            type: "customer",
            gstin: "37AAAVA1234S1Z6",
          },
          {
            name: "Visakhapatnam Steel Logistics",
            type: "customer",
            gstin: "37AAAVL1234T1Z1",
          },
          {
            name: "Hyderabad Pharma Supply Chain",
            type: "customer",
            gstin: "36AAAHP1234U1Z4",
          },
          {
            name: "Warangal Grain Merchants",
            type: "customer",
            gstin: "36AAAWG1234V1Z7",
          },
        ])
        .returning({
          id: organizations.id,
          name: organizations.name,
          type: organizations.type,
        });

      const [platformOrganization] = await tx
        .insert(organizations)
        .values({
          name: "Freight Intelligence Platform",
          type: "platform",
        })
        .returning({
          id: organizations.id,
          name: organizations.name,
          type: organizations.type,
        });

      if (!platformOrganization) {
        throw new Error("Failed to create platform organization");
      }

      const organizationRows = [
        ...customerOrganizationRows,
        platformOrganization,
      ];

      // console.log("Seeded organizations:", organizationRows);

      const customerUserRows = await tx
        .insert(users)
        .values(
          customerOrganizationRows.flatMap(({ id, name }, index) => {
            const orgNumber = String(index + 1).padStart(2, "0");

            return [
              {
                orgId: id,
                email: `customer${orgNumber}.operations@example.com`,
                name: `${name} Operations`,
                role: "customer" as const,
              },
              {
                orgId: id,
                email: `customer${orgNumber}.logistics@example.com`,
                name: `${name} Logistics`,
                role: "customer" as const,
              },
            ];
          }),
        )
        .returning({
          id: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
          orgId: users.orgId,
        });

      const adminUserRows = await tx
        .insert(users)
        .values([
          {
            orgId: platformOrganization.id,
            email: "platform.admin.operations@example.com",
            name: "Platform Operations Admin",
            role: "admin" as const,
          },
          {
            orgId: platformOrganization.id,
            email: "platform.admin.support@example.com",
            name: "Platform Support Admin",
            role: "admin" as const,
          },
        ])
        .returning({
          id: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
        });

      const userRows = [...customerUserRows, ...adminUserRows];

      // console.log(
      //   "Seeded users:",
      //   userRows.map(({ id, name, email, role }) => ({
      //     id,
      //     name,
      //     email,
      //     role,
      //   })),
      // );

      const hubNames = [...locationIds.keys()];
      const vehicleTypeNames = [...vehicleTypeIdMap.keys()];
      const registrationPrefixes = ["TN-72", "TN-69", "TN-84"];
      const vehicleRows = Array.from({ length: 60 }, (_, index) => {
        const hubName = hubNames[index % hubNames.length]!;
        const vehicleTypeName =
          vehicleTypeNames[index % vehicleTypeNames.length]!;
        const registrationPrefix =
          registrationPrefixes[index % registrationPrefixes.length]!;
        const seriesFirstLetter = String.fromCharCode(
          65 + Math.floor(index / 26),
        );
        const seriesSecondLetter = String.fromCharCode(65 + (index % 26));
        const registrationNumber = String(1000 + index).padStart(4, "0");

        return {
          registrationNo: `${registrationPrefix}-${seriesFirstLetter}${seriesSecondLetter}-${registrationNumber}`,
          vehicleTypeId: vehicleTypeIdMap.get(vehicleTypeName)!,
          homeLocationId: locationIds.get(hubName)!,
          currentLocationId: locationIds.get(hubName)!,
        };
      });

      const vehicleRowsInserted = await tx
        .insert(vehicles)
        .values(vehicleRows)
        .returning({
          id: vehicles.id,
          registrationNo: vehicles.registrationNo,
          vehicleTypeId: vehicles.vehicleTypeId,
          homeLocationId: vehicles.homeLocationId,
          currentLocationId: vehicles.currentLocationId,
        });

      // console.log("Seeded vehicles:", vehicleRowsInserted);

      const toUtcDay = (date: Date): Date =>
        new Date(
          Date.UTC(
            date.getUTCFullYear(),
            date.getUTCMonth(),
            date.getUTCDate(),
          ),
        );
      const addUtcDays = (date: Date, days: number): Date =>
        new Date(
          Date.UTC(
            date.getUTCFullYear(),
            date.getUTCMonth(),
            date.getUTCDate() + days,
          ),
        );
      const toDateKey = (date: Date): string => date.toISOString().slice(0, 10);
      const today = toUtcDay(new Date("2026-12-01T00:00:00Z"));
      const quoteDateRangeStart = addUtcDays(today, -365);
      const quoteDates = Array.from({ length: 373 }, (_, offset) =>
        addUtcDays(quoteDateRangeStart, offset),
      );
      const isDiwaliSurgeDate = (date: Date): boolean =>
        date.getUTCMonth() >= 7 && date.getUTCMonth() <= 9;
      const weightedQuoteDates = quoteDates.flatMap((date) =>
        Array.from({ length: isDiwaliSurgeDate(date) ? 5 : 2 }, () => date),
      );

      const customerUsersByOrg = new Map(
        customerOrganizationRows.map((organization) => [
          organization.id,
          customerUserRows.filter((user) => user.orgId === organization.id),
        ]),
      );
      const allCategoryNames = [...goodsCategoryIdMap.keys()];
      const sivakasiRouteIds = routeResults
        .filter(({ originId }) => originId === locationIds.get("Sivakasi"))
        .map(({ id }) => id);
      const routeById = new Map(routeResults.map((route) => [route.id, route]));
      const vehicleIdsByType = new Map(
        vehicleTypeRows.map(({ id }) => [
          id,
          vehicleRowsInserted
            .filter((vehicle) => vehicle.vehicleTypeId === id)
            .map((vehicle) => vehicle.id),
        ]),
      );
      const conversionFlags = [
        ...Array.from({ length: 3750 }, () => true),
        ...Array.from({ length: 1250 }, () => false),
      ];
      for (let index = conversionFlags.length - 1; index > 0; index--) {
        const swapIndex = randInt(rng, 0, index);
        [conversionFlags[index], conversionFlags[swapIndex]] = [
          conversionFlags[swapIndex]!,
          conversionFlags[index]!,
        ];
      }

      const quoteRows = Array.from({ length: 5000 }, (_, index) => {
        const shipDate = pickRandom(rng, weightedQuoteDates);
        const isSurgeDate = isDiwaliSurgeDate(shipDate);
        const categoryName =
          isSurgeDate && rng() < 0.75
            ? pickRandom(rng, ["fireworks", "general"])
            : pickRandom(rng, allCategoryNames);
        const isSivakasiCargo =
          isSurgeDate &&
          (categoryName === "fireworks" || categoryName === "general") &&
          rng() < 0.7142857143 &&
          sivakasiRouteIds.length > 0;
        const category = goodsCategoryByName.get(categoryName)!;
        const routeId = isSivakasiCargo
          ? pickRandom(rng, sivakasiRouteIds)
          : pickRandom(
              rng,
              routeResults.map(({ id }) => id),
            );
        const route = routeById.get(routeId)!;
        const eligibleVehicleTypeNames =
          isSurgeDate &&
          (categoryName === "fireworks" || categoryName === "general")
            ? vehicleTypeRows
                .filter(
                  ({ bodyType }) =>
                    bodyType === "closed" || bodyType === "container",
                )
                .map(({ name }) => name)
            : categoryName === "containerized"
              ? ["40ft_container"]
              : vehicleTypeRows.map(({ name }) => name);
        const vehicleTypeName = pickRandom(rng, eligibleVehicleTypeNames);
        const vehicleType = vehicleTypeByName.get(vehicleTypeName)!;
        const weightKg = randInt(
          rng,
          Math.round(vehicleType.maxPayloadKg * 0.25),
          Math.round(vehicleType.maxPayloadKg * 0.85),
        );
        const baseRate = Math.max(
          route.distanceKm * vehicleType.baseRatePerKm,
          vehicleType.minChargeInr,
        );
        const handlingSurcharge = Math.round(
          (baseRate * category.handlingSurchargePct) / 100,
        );
        const organization = pickRandom(rng, customerOrganizationRows);
        const organizationUsers = customerUsersByOrg.get(organization.id)!;
        const createdBy = pickRandom(rng, organizationUsers);
        const isConverted = conversionFlags[index]!;
        const status = isConverted
          ? ("accepted" as const)
          : rng() < 0.6
            ? ("expired" as const)
            : ("draft" as const);

        return {
          id: randomUUID(),
          orgId: organization.id,
          createdBy: createdBy.id,
          routeId,
          vehicleTypeId: vehicleType.id,
          goodsCategoryId: category.id,
          weightKg,
          shipDate: toDateKey(shipDate),
          breakdownJson: {
            baseRate,
            tollEstimate: route.tollEstimateInr,
            handlingSurcharge,
          },
          totalInr: baseRate + route.tollEstimateInr + handlingSurcharge,
          status,
          createdAt: addUtcDays(shipDate, -randInt(rng, 1, 14)),
        };
      });

      for (const quoteChunk of chunkArray(quoteRows, 500)) {
        await tx.insert(quotes).values(quoteChunk);
      }

      const acceptedQuotes = quoteRows.filter(
        ({ status }) => status === "accepted",
      );
      const delayedQuoteIds = new Set(
        [...acceptedQuotes]
          .sort(() => rng() - 0.5)
          .slice(0, 825)
          .map(({ id }) => id),
      );
      const vehicleSchedules = new Map<
        string,
        Array<{ start: number; end: number }>
      >();
      const shipmentRows = [...acceptedQuotes]
        .sort((left, right) => left.shipDate.localeCompare(right.shipDate))
        .map((quote, index) => {
          const pickupDate = toUtcDay(new Date(`${quote.shipDate}T00:00:00Z`));
          const route = routeById.get(quote.routeId)!;
          const deliveryDate = addUtcDays(
            pickupDate,
            Math.max(1, Math.ceil(Number(route.estHours) / 24)),
          );
          const candidateVehicleIds =
            vehicleIdsByType.get(quote.vehicleTypeId) ?? [];
          const vehicleId = candidateVehicleIds.find((candidateId) => {
            const schedules = vehicleSchedules.get(candidateId) ?? [];
            return schedules.every(
              ({ start, end }) =>
                end < pickupDate.getTime() || start > deliveryDate.getTime(),
            );
          });

          if (vehicleId) {
            const schedules = vehicleSchedules.get(vehicleId) ?? [];
            schedules.push({
              start: pickupDate.getTime(),
              end: deliveryDate.getTime(),
            });
            vehicleSchedules.set(vehicleId, schedules);
          }

          const isDelayed = delayedQuoteIds.has(quote.id);
          const isFuture = pickupDate.getTime() > today.getTime();
          const status = isFuture
            ? ("booked" as const)
            : isDelayed
              ? ("delayed" as const)
              : pickupDate.getTime() === today.getTime()
                ? ("dispatched" as const)
                : ("delivered" as const);

          return {
            id: randomUUID(),
            trackingCode: `SHIP-${String(index + 1).padStart(6, "0")}`,
            orgId: quote.orgId,
            vehicleId: vehicleId ?? null,
            quoteId: quote.id,
            routeId: quote.routeId,
            goodsCategoryId: quote.goodsCategoryId,
            weightKg: quote.weightKg,
            status,
            plannedPickupDate: quote.shipDate,
            plannedDeliveryDate: toDateKey(deliveryDate),
            actualPickupAt:
              status === "booked"
                ? null
                : new Date(`${quote.shipDate}T06:00:00Z`),
            deliveredAt:
              status === "delivered"
                ? new Date(`${toDateKey(deliveryDate)}T18:00:00Z`)
                : null,
          };
        });

      for (const shipmentChunk of chunkArray(shipmentRows, 500)) {
        await tx.insert(shipments).values(shipmentChunk);
      }

      const shipmentEventRows = shipmentRows
        .filter(({ status }) => status === "delayed")
        .map((shipment) => {
          const route = routeById.get(shipment.routeId)!;
          const originName =
            seededLocations.find(({ id }) => id === route.originId)?.name ??
            "Unknown origin";
          const destinationName =
            seededLocations.find(({ id }) => id === route.destinationId)
              ?.name ?? "Unknown destination";
          const deliveryDate = new Date(
            `${shipment.plannedDeliveryDate}T00:00:00Z`,
          );
          const month = deliveryDate.getUTCMonth();
          const isMonsoonLane =
            month >= 9 &&
            month <= 11 &&
            ((originName === "Tirunelveli" && destinationName === "Chennai") ||
              destinationName === "Kochi");
          const isPortLane =
            originName === "Tuticorin (Thoothukudi)" ||
            destinationName === "Tuticorin (Thoothukudi)" ||
            originName === "Kochi" ||
            destinationName === "Kochi";
          const delayHours = isMonsoonLane
            ? randInt(rng, 2, 6)
            : isPortLane
              ? randInt(rng, 3, 8)
              : randInt(rng, 3, 8) / 2;
          const locationName = isMonsoonLane
            ? destinationName
            : isPortLane
              ? originName === "Kochi" ||
                originName === "Tuticorin (Thoothukudi)"
                ? originName
                : destinationName
              : "Checkpost";

          return {
            id: randomUUID(),
            orgId: shipment.orgId,
            shipmentId: shipment.id,
            eventType: "delay" as const,
            locationName,
            delayHours: delayHours.toString(),
            notes: isMonsoonLane
              ? "Northeast monsoon route delay"
              : isPortLane
                ? "Port congestion delay"
                : "Checkpost or document verification delay",
            occurredAt: new Date(`${shipment.plannedDeliveryDate}T18:00:00Z`),
          };
        });

      for (const eventChunk of chunkArray(shipmentEventRows, 500)) {
        await tx.insert(shipmentEvents).values(eventChunk);
      }

      const activeVehicleIds = shipmentRows
        .filter((v) => v.vehicleId !== null)
        .filter(({ plannedPickupDate, plannedDeliveryDate }) => {
          const pickupDate = new Date(`${plannedPickupDate}T00:00:00Z`);
          const deliveryDate = new Date(`${plannedDeliveryDate}T00:00:00Z`);
          return pickupDate <= today && deliveryDate >= today;
        })
        .map(({ vehicleId }) => vehicleId!); // Non-null assertion since we filtered out nulls
      if (activeVehicleIds.length > 0) {
        await tx
          .update(vehicles)
          .set({ status: "booked" })
          .where(inArray(vehicles.id, activeVehicleIds));
      }

      // console.log(
      //   `Seeded ${quoteRows.length} quotes, ${shipmentRows.length} shipments, and ${shipmentEventRows.length} delay events.`,
      // );
    });
  } finally {
    await pool.end();
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
