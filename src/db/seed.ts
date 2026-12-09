import { sql } from "drizzle-orm";
import { db, pool } from "./index";

import { goodsCategories, locations, routes, vehicleTypes } from "./schema";

export async function main() {
  try {
    await db.transaction(async (tx) => {
      await tx.execute(
        sql.raw(
          `TRUNCATE TABLE "locations", "routes", "vehicle_types", "goods_categories" CASCADE;`,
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

      await tx.insert(routes).values(routeRows);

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
        .returning({ id: vehicleTypes.id, name: vehicleTypes.name });

      const vehicleTypeIdMap = new Map(
        vehicleTypeRows.map(({ name, id }) => [name, id] as const),
      );
      console.log("Seeded vehicle types:", vehicleTypeIdMap);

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
        .returning({ id: goodsCategories.id, name: goodsCategories.name });

      const goodsCategoryIdMap = new Map(
        goodsCategoryRows.map(({ name, id }) => [name, id] as const),
      );
      console.log("Seeded goods categories:", goodsCategoryIdMap);
    });
  } finally {
    await pool.end();
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
