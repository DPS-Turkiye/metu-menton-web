import { describe, expect, it } from "vitest";

import {
  isOdtuDepartment,
  ODTU_DEPARTMENT_GROUPS,
  ODTU_DEPARTMENTS,
  OdtuUnitGroup,
} from "@/lib/odtu-departments";

describe("ODTÜ departments", () => {
  it("groups every faculty and graduate school once", () => {
    expect(ODTU_DEPARTMENT_GROUPS.map(({ group }) => group)).toEqual(
      Object.values(OdtuUnitGroup),
    );
  });

  it("lists each department once", () => {
    expect(new Set(ODTU_DEPARTMENTS).size).toBe(ODTU_DEPARTMENTS.length);
  });

  it("trusts only listed departments", () => {
    expect(isOdtuDepartment("Bilgisayar Mühendisliği")).toBe(true);
    expect(isOdtuDepartment("Enformatik Enstitüsü")).toBe(true);
    expect(isOdtuDepartment("bilgisayar mühendisliği")).toBe(false);
    expect(isOdtuDepartment("")).toBe(false);
  });
});
