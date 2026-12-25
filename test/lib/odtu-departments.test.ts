import { describe, expect, it } from "vitest";

import { Locale } from "@/lib/i18n";
import {
  isOdtuDepartment,
  ODTU_DEPARTMENT_GROUPS,
  ODTU_DEPARTMENTS,
  OdtuUnitGroup,
  odtuUnitName,
  odtuUnitOptions,
  odtuUnitSearchText,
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

describe("ODTÜ names in the reader's language", () => {
  it("has one English name for every listed department", () => {
    const names = ODTU_DEPARTMENTS.map((name) => odtuUnitName(name, Locale.En));
    expect(names.filter((name) => ODTU_DEPARTMENTS.includes(name))).toEqual([]);
    expect(new Set(names).size).toBe(ODTU_DEPARTMENTS.length);
  });

  it.each([
    [
      "Elektrik-Elektronik Mühendisliği",
      "Electrical and Electronics Engineering",
    ],
    ["MAKİNE MÜHENDİSLİĞİ", "Mechanical Engineering"],
    ["Fen-Edebiyat Fakültesi", "Faculty of Arts and Sciences"],
  ])("reads the record's own spelling %s", (stored, english) => {
    expect(odtuUnitName(stored, Locale.En)).toBe(english);
  });

  it("keeps the stored name in Turkish, and one it does not know in English", () => {
    expect(odtuUnitName("Elektrik-Elektronik Mühendisliği", Locale.Tr)).toBe(
      "Elektrik-Elektronik Mühendisliği",
    );
    expect(odtuUnitName("Rektörlük", Locale.En)).toBe("Rektörlük");
    expect(odtuUnitName(null, Locale.En)).toBeNull();
  });

  it("orders translated options by the shown name and keeps the stored value", () => {
    const names = ["Fen Bilimleri Enstitüsü", "Enformatik Enstitüsü"];
    expect(odtuUnitOptions(names, Locale.En)).toEqual([
      {
        value: "Enformatik Enstitüsü",
        label: "Graduate School of Informatics",
      },
      {
        value: "Fen Bilimleri Enstitüsü",
        label: "Graduate School of Natural and Applied Sciences",
      },
    ]);
    expect(odtuUnitOptions(names, Locale.Tr).map(({ label }) => label)).toEqual(
      names,
    );
  });

  it("is searched in either language", () => {
    expect(odtuUnitSearchText("Fizik")).toBe("Fizik Physics");
    expect(odtuUnitSearchText(null)).toBe("");
  });
});
