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
 * ODTÜ's official Turkish spelling in every locale: the "Bölüm" column of oidb.metu.edu.tr/tr/lisans-programlari, and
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
