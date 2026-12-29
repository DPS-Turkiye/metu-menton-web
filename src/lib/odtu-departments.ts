import { Locale } from "@/lib/i18n";
import { foldTurkish } from "@/lib/utils";

/** The faculty or graduate school a group of departments sits under; each has a heading in the sign-up messages. */
export enum OdtuUnitGroup {
  Architecture = "ARCHITECTURE",
  ArtsAndSciences = "ARTS_AND_SCIENCES",
  EconomicAndAdministrative = "ECONOMIC_AND_ADMINISTRATIVE",
  Education = "EDUCATION",
  Engineering = "ENGINEERING",
  GraduateSchools = "GRADUATE_SCHOOLS",
}

export interface OdtuDepartmentGroup {
  group: OdtuUnitGroup;
  departments: readonly string[];
}

/**
 * ODTÜ's departments as the sign-up "Bölüm" list offers them. The names are what the backend stores, so they stay in
 * ODTÜ's official Turkish spelling in every locale (`odtuUnitName` is how they read on screen): the "Bölüm" column of oidb.metu.edu.tr/tr/lisans-programlari, and
 * the five graduate schools of oidb.metu.edu.tr/tr/lisansustu-programlar for programs outside these departments.
 */
export const ODTU_DEPARTMENT_GROUPS: readonly OdtuDepartmentGroup[] = [
  {
    group: OdtuUnitGroup.Architecture,
    departments: ["Endüstriyel Tasarım", "Mimarlık", "Şehir ve Bölge Planlama"],
  },
  {
    group: OdtuUnitGroup.ArtsAndSciences,
    departments: [
      "Biyolojik Bilimler",
      "Felsefe",
      "Fizik",
      "İstatistik",
      "Kimya",
      "Matematik",
      "Psikoloji",
      "Sosyoloji",
      "Tarih",
    ],
  },
  {
    group: OdtuUnitGroup.EconomicAndAdministrative,
    departments: [
      "İktisat",
      "İşletme",
      "Siyaset Bilimi ve Kamu Yönetimi",
      "Uluslararası İlişkiler",
    ],
  },
  {
    group: OdtuUnitGroup.Education,
    departments: [
      "Beden Eğitimi ve Spor Öğretmenliği",
      "Bilgisayar ve Öğretim Teknolojileri Eğitimi",
      "Matematik ve Fen Bilimleri Eğitimi",
      "Temel Eğitim",
      "Yabancı Diller Eğitimi",
    ],
  },
  {
    group: OdtuUnitGroup.Engineering,
    departments: [
      "Bilgisayar Mühendisliği",
      "Çevre Mühendisliği",
      "Elektrik ve Elektronik Mühendisliği",
      "Endüstri Mühendisliği",
      "Gıda Mühendisliği",
      "Havacılık ve Uzay Mühendisliği",
      "İnşaat Mühendisliği",
      "Jeoloji Mühendisliği",
      "Kimya Mühendisliği",
      "Maden Mühendisliği",
      "Makina Mühendisliği",
      "Metalurji ve Malzeme Mühendisliği",
      "Petrol ve Doğal Gaz Mühendisliği",
    ],
  },
  {
    group: OdtuUnitGroup.GraduateSchools,
    departments: [
      "Fen Bilimleri Enstitüsü",
      "Sosyal Bilimler Enstitüsü",
      "Enformatik Enstitüsü",
      "Uygulamalı Matematik Enstitüsü",
      "Deniz Bilimleri Enstitüsü",
    ],
  },
];

export const ODTU_DEPARTMENTS: readonly string[] =
  ODTU_DEPARTMENT_GROUPS.flatMap(({ departments }) => departments);

/** Whether `value` is one of the listed departments, so a select's value can be trusted. */
export function isOdtuDepartment(value: string): boolean {
  return ODTU_DEPARTMENTS.includes(value);
}

/**
 * The English names of ODTÜ's departments, graduate schools and faculties, from oidb.metu.edu.tr/en
 * (undergraduate-programs-and-degrees, graduate-programs-and-degrees). Two differ from that page's "Department" column:
 * it has "Physics Education and Sports", which the department itself writes "Physical", and "Electronic Engineering"
 * next to a program and a department site that say "Electronics".
 */
const ENGLISH_UNIT_NAMES: Readonly<Record<string, string>> = {
  "Endüstriyel Tasarım": "Industrial Design",
  Mimarlık: "Architecture",
  "Şehir ve Bölge Planlama": "City and Regional Planning",
  "Biyolojik Bilimler": "Biological Sciences",
  Felsefe: "Philosophy",
  Fizik: "Physics",
  İstatistik: "Statistics",
  Kimya: "Chemistry",
  Matematik: "Mathematics",
  Psikoloji: "Psychology",
  Sosyoloji: "Sociology",
  Tarih: "History",
  İktisat: "Economics",
  İşletme: "Business Administration",
  "Siyaset Bilimi ve Kamu Yönetimi":
    "Political Science and Public Administration",
  "Uluslararası İlişkiler": "International Relations",
  "Beden Eğitimi ve Spor Öğretmenliği": "Physical Education and Sports",
  "Bilgisayar ve Öğretim Teknolojileri Eğitimi":
    "Computer Education and Instructional Technology",
  "Matematik ve Fen Bilimleri Eğitimi": "Mathematics and Science Education",
  "Temel Eğitim": "Elementary and Early Childhood Education",
  "Yabancı Diller Eğitimi": "Foreign Language Education",
  "Bilgisayar Mühendisliği": "Computer Engineering",
  "Çevre Mühendisliği": "Environmental Engineering",
  "Elektrik ve Elektronik Mühendisliği":
    "Electrical and Electronics Engineering",
  "Endüstri Mühendisliği": "Industrial Engineering",
  "Gıda Mühendisliği": "Food Engineering",
  "Havacılık ve Uzay Mühendisliği": "Aerospace Engineering",
  "İnşaat Mühendisliği": "Civil Engineering",
  "Jeoloji Mühendisliği": "Geological Engineering",
  "Kimya Mühendisliği": "Chemical Engineering",
  "Maden Mühendisliği": "Mining Engineering",
  "Makina Mühendisliği": "Mechanical Engineering",
  "Metalurji ve Malzeme Mühendisliği":
    "Metallurgical and Materials Engineering",
  "Petrol ve Doğal Gaz Mühendisliği": "Petroleum and Natural Gas Engineering",
  "Fen Bilimleri Enstitüsü": "Graduate School of Natural and Applied Sciences",
  "Sosyal Bilimler Enstitüsü": "Graduate School of Social Sciences",
  "Enformatik Enstitüsü": "Graduate School of Informatics",
  "Uygulamalı Matematik Enstitüsü": "Graduate School of Applied Mathematics",
  "Deniz Bilimleri Enstitüsü": "Graduate School of Marine Sciences",
  "Mimarlık Fakültesi": "Faculty of Architecture",
  "Fen Edebiyat Fakültesi": "Faculty of Arts and Sciences",
  "İktisadi ve İdari Bilimler Fakültesi":
    "Faculty of Economic and Administrative Sciences",
  "Eğitim Fakültesi": "Faculty of Education",
  "Mühendislik Fakültesi": "Faculty of Engineering",
};

/** ODTÜ's records spell some names their own way: "Elektrik-Elektronik", "Fen-Edebiyat", "Makine". */
function unitKey(name: string) {
  return foldTurkish(name)
    .replaceAll("-", " ")
    .replace(/\sve\s/g, " ")
    .replace(/\s+/g, " ")
    .replace("makine", "makina")
    .trim();
}

const ENGLISH_BY_KEY: ReadonlyMap<string, string> = new Map(
  Object.entries(ENGLISH_UNIT_NAMES).map(([name, english]) => [
    unitKey(name),
    english,
  ]),
);

/** A stored department or faculty name as `locale` reads it; one we have no English name for stays as stored. */
export function odtuUnitName<T extends string | null>(
  name: T,
  locale: Locale,
): T | string {
  if (name === null || locale === Locale.Tr) return name;
  return ENGLISH_BY_KEY.get(unitKey(name)) ?? name;
}

/** What a search reads for a stored name: people look for a department in either language. */
export function odtuUnitSearchText(name: string | null) {
  if (name === null) return "";
  return `${name} ${odtuUnitName(name, Locale.En)}`;
}

/**
 * Select options for stored names: the value stays the stored one, the label follows `locale`. The names come in their
 * Turkish order, so only the translated labels are sorted again.
 */
export function odtuUnitOptions(names: readonly string[], locale: Locale) {
  const options = names.map((value) => ({
    value,
    label: odtuUnitName(value, locale),
  }));
  if (locale === Locale.Tr) return options;
  return options.toSorted((a, b) => a.label.localeCompare(b.label, locale));
}
