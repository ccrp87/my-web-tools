import { describe, expect, it } from "vitest";
import { applySvgColor, filterCloudIconCategories } from "./cloudIcons";
import type { CloudIconCategory } from "./cloudIcons";

const CATEGORIES: CloudIconCategory[] = [
  {
    name: "Bases de datos",
    icons: [
      { name: "Cosmos DB", file: "azure/db--cosmos-db.svg", keywords: ["documentos"] },
      { name: "SQL Database", file: "azure/db--sql-database.svg" },
    ],
  },
  { name: "Cómputo", icons: [{ name: "Virtual Machine", file: "azure/compute--vm.svg" }] },
];

describe("filterCloudIconCategories", () => {
  it("devuelve todo cuando la búsqueda está vacía", () => {
    expect(filterCloudIconCategories(CATEGORIES, "  ")).toEqual(CATEGORIES);
  });

  it("filtra por nombre sin distinguir mayúsculas y descarta categorías vacías", () => {
    const result: CloudIconCategory[] = filterCloudIconCategories(CATEGORIES, "sql");
    expect(result).toEqual([{ name: "Bases de datos", icons: [CATEGORIES[0].icons[1]] }]);
  });

  it("coincide con el nombre de la categoría ignorando tildes", () => {
    const result: CloudIconCategory[] = filterCloudIconCategories(CATEGORIES, "computo");
    expect(result.map((category) => category.name)).toEqual(["Cómputo"]);
  });

  it("busca también en las palabras clave", () => {
    const result: CloudIconCategory[] = filterCloudIconCategories(CATEGORIES, "Documentos");
    expect(result).toEqual([{ name: "Bases de datos", icons: [CATEGORIES[0].icons[0]] }]);
  });
});

describe("applySvgColor", () => {
  it("reemplaza todas las apariciones de currentColor", () => {
    const svg: string = '<svg stroke="currentColor"><path fill="currentColor"/></svg>';
    expect(applySvgColor(svg, "#1e1e1e")).toBe('<svg stroke="#1e1e1e"><path fill="#1e1e1e"/></svg>');
  });
});
