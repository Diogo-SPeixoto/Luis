import "server-only";
import { db } from "./db";

export async function getKitFormOptions() {
  const [cities, properties, experiences] = await Promise.all([
    db.city.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.property.findMany({ select: { id: true, title: true }, orderBy: { title: "asc" } }),
    db.experience.findMany({ select: { id: true, title: true, pricePerPerson: true }, orderBy: { createdAt: "asc" } }),
  ]);
  return {
    cities,
    properties: properties.map((p) => ({ id: p.id, name: p.title })),
    experiences,
  };
}
