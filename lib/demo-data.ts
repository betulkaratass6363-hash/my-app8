const students = [
  "Deniz Yılmaz", "İpek Çelik", "Bora Arı", "Melis Akın", "Emre Şahin",
  "Duru Öz", "Nehir Yalçın", "Efe Kurt", "Sude Kaya", "Yaren Koç",
  "Cem Acar", "Ela Güneş", "Arda Öztürk", "Yağmur Polat",
];

export const demoTeachers = ["Selin Aydın", "Mert Arslan", "Zeynep Demir"];
export const demoAdministrator = "Ada Tunç";
export const demoStudent = students[0];
export const demoTeacher = demoTeachers[0];

const catalog = [
  {
    code: "WEB 203", name: "Veritabanı Yönetim Sistemleri", teacher: demoTeacher,
    weeks: ["Veri modeli ve anahtarlar", "ER diyagramları", "SQL ile sorgulama", "Normalizasyon", "Satır düzeyinde güvenlik"],
    tasks: ["Kütüphane veri modeli", "SQL sorgu portföyü"],
  },
  {
    code: "WEB 201", name: "Web Programlama", teacher: demoTeachers[1],
    weeks: ["Web mimarisi", "HTML ve erişilebilirlik", "Duyarlı arayüzler", "Formlar ve doğrulama", "Yayımlama"],
    tasks: ["Duyarlı ders sitesi", "Erişilebilir form"],
  },
  {
    code: "YAZ 202", name: "Yazılım Mühendisliği", teacher: demoTeacher,
    weeks: ["Gereksinim analizi", "Kullanıcı hikâyeleri", "Sürüm kontrolü", "Otomatik test", "Sürüm planı"],
    tasks: ["Gereksinim dosyası", "Test planı"],
  },
  {
    code: "WEB 210", name: "Web Erişilebilirliği", teacher: demoTeacher,
    weeks: ["Semantik HTML", "Klavye ile gezinme", "Renk karşıtlığı", "Form hata mesajları", "Erişilebilirlik denetimi"],
    tasks: ["Klavye erişimi denetimi", "Form iyileştirmesi"],
  },
  {
    code: "BIL 205", name: "Veri Yapıları", teacher: demoTeachers[2],
    weeks: ["Listeler ve diziler", "Yığınlar ve kuyruklar", "Arama algoritmaları", "Ağaçlar", "Graf dolaşımı"],
    tasks: ["Kuyruk uygulaması", "Arama karşılaştırması"],
  },
  {
    code: "WEB 208", name: "Arayüz Tasarımı", teacher: demoTeachers[1],
    weeks: ["Bilgi mimarisi", "Tipografi ve renk", "Arayüz bileşenleri", "Prototipleme", "Kullanılabilirlik testi"],
    tasks: ["Mobil arayüz taslağı", "Prototip sunumu"],
  },
];

export const demoCourses = catalog.map((course, courseIndex) => {
  const roster = students.filter((_, index) => index === 0 ? courseIndex < 3 : (index + courseIndex) % 4 !== 0);
  const assignments = course.tasks.map((title, taskIndex) => ({
    id: `${course.code}-${taskIndex}`,
    title,
    due: taskIndex === 0 ? "15 Ocak · 18.00" : "22 Ocak · 18.00",
    submissions: roster.filter((_, index) => taskIndex === 0 || index % 3 === 1)
      .map((student, index) => ({
        student,
        score: taskIndex === 1 || index % 5 === 4 ? null : 70 + (index * 7 + courseIndex * 5) % 31,
      })),
  }));
  return { ...course, roster, assignments };
});

export const demoRoleCounts = [
  { key: "ogrenci", label: "Öğrenci", value: students.length },
  { key: "ogretmen", label: "Öğretmen", value: demoTeachers.length },
  { key: "yonetici", label: "Yönetici", value: 1 },
];
