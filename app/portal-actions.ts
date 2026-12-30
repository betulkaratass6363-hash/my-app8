"use server";

import { redirect } from "next/navigation";
import { courseHref, parseCourseWeek } from "@/lib/course-workspace";
import { requirePortalSession, roleLabels, rolePanels, type Role } from "@/lib/portal";

const bucket = "ders-teslimleri";
const uploadLimit = 4 * 1024 * 1024;

function text(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function numericId(value: string) {
  return /^[1-9]\d{0,17}$/.test(value);
}

function coursePath(courseId: string) {
  if (!numericId(courseId)) redirect("/dersler");
  return `/dersler/${courseId}`;
}

function notice(path: string, message: string, error = false, anchor = ""): never {
  const [pathname, search] = path.split("?");
  const query = new URLSearchParams(search);
  query.set("mesaj", message);
  if (error) query.set("hata", "1");
  redirect(`${pathname}?${query}${anchor}`);
}

function failed(path: string): never {
  notice(path, "İşlem tamamlanamadı. Bilgileri ve erişim yetkini kontrol et.", true);
}

export async function prepareSampleCourses() {
  const { db, profile } = await requirePortalSession();
  const path = "/ogretmen";
  if (profile.rol !== "ogretmen") failed(path);
  const { data, error } = await db.rpc("ornek_dersleri_hazirla");
  if (error?.code === "PGRST202" || error?.code === "42P01") {
    notice(path, "Örnek dersler için haftalık içerik ve örnek ders SQL güncellemeleri gerekiyor.", true);
  }
  if (error) failed(path);
  const result = data as { ders: number; hafta: number; odev: number };
  if (result.ders + result.hafta + result.odev === 0) {
    notice(path, "Örnek derslerin zaten hazır.");
  }
  notice(path, `${result.ders} ders, ${result.hafta} hafta ve ${result.odev} ödev eklendi.`);
}

export async function saveCourse(courseId: string | null, dashboard: boolean, form: FormData) {
  const { db, user, profile } = await requirePortalSession();
  const newCoursePath = dashboard ? rolePanels[profile.rol].href : "/dersler";
  const path = courseId ? coursePath(courseId) : newCoursePath;
  if (profile.rol === "ogrenci" || (courseId && profile.rol !== "ogretmen")) failed(path);

  const ad = text(form, "ad");
  const aciklama = text(form, "aciklama");
  if (!ad || ad.length > 120 || aciklama.length > 2000) failed(path);

  const request = courseId
    ? db.from("dersler").update({ ad, aciklama }).eq("id", courseId)
    : db.from("dersler").insert({
      ad,
      aciklama,
      ogretmen_id: profile.rol === "yonetici" ? text(form, "ogretmen_id") : user.id,
    });
  const { data, error } = await request.select("id").single();
  if (error) failed(path);
  notice(courseHref(`/dersler/${data.id}`, { section: courseId ? "yonet" : undefined }), courseId ? "Ders güncellendi." : "Ders oluşturuldu.");
}

export async function assignTeacher(courseId: string, form: FormData) {
  const path = courseHref(coursePath(courseId), { section: "yonet" });
  const { db, profile } = await requirePortalSession();
  if (profile.rol !== "yonetici") failed(path);

  const teacherId = text(form, "ogretmen_id");
  const { error } = await db.from("dersler").update({ ogretmen_id: teacherId })
    .eq("id", courseId).select("id").single();
  if (error?.code === "23503") notice(path, "Öğretmen rolündeki bir kullanıcıyı seç.", true);
  if (error) failed(path);
  notice(path, "Dersin öğretmeni güncellendi.");
}

export async function saveCourseWeek(courseId: string, weekId: string | null, form: FormData) {
  const week = parseCourseWeek(text(form, "hafta_no"));
  const path = courseHref(coursePath(courseId), { week });
  const anchor = "#haftalik-plan";
  const { db, profile } = await requirePortalSession();
  if (profile.rol !== "ogretmen" || (weekId !== null && !numericId(weekId))) failed(path);

  const baslik = text(form, "baslik");
  const aciklama = text(form, "aciklama");
  if (!week || !baslik ||
      baslik.length > 120 || aciklama.length > 4000) {
    notice(path, "1 ile 52 arasında bir hafta numarası ve konu başlığı gir.", true, anchor);
  }

  const values = { hafta_no: week, baslik, aciklama };
  const request = weekId
    ? db.from("ders_haftalari").update(values).eq("id", weekId).eq("ders_id", courseId)
    : db.from("ders_haftalari").insert({ ...values, ders_id: courseId });
  const { error } = await request.select("id").single();
  if (error?.code === "23505") notice(path, "Bu hafta ders planında zaten var.", true, anchor);
  if (error) notice(path, "Hafta kaydedilemedi. Ders yetkini ve kurulumunu kontrol et.", true, anchor);
  notice(path, weekId ? "Haftanın konusu güncellendi." : "Hafta ders planına eklendi.", false, anchor);
}

export async function addEnrollment(courseId: string, form: FormData) {
  const { db, user, profile } = await requirePortalSession();
  const path = courseHref(coursePath(courseId), { section: profile.rol === "yonetici" ? "yonet" : undefined });
  if (profile.rol === "ogretmen") failed(path);
  const ogrenciId = profile.rol === "yonetici" ? text(form, "ogrenci_id") : user.id;
  const { error } = await db.from("kayitlar").insert({ ders_id: courseId, ogrenci_id: ogrenciId });
  if (error?.code === "23505") notice(path, "Öğrenci bu derse zaten kayıtlı.", true);
  if (error) failed(path);
  notice(path, "Ders kaydı oluşturuldu.");
}

export async function removeEnrollment(courseId: string, studentId: string) {
  const path = courseHref(coursePath(courseId), { section: "yonet" });
  const { db, profile } = await requirePortalSession();
  if (profile.rol !== "yonetici") failed(path);
  const { error } = await db.from("kayitlar").delete()
    .eq("ders_id", courseId).eq("ogrenci_id", studentId).select("ders_id").single();
  if (error) failed(path);
  notice(path, "Ders kaydı kaldırıldı.");
}

export async function createAssignment(courseId: string, form: FormData) {
  const path = courseHref(coursePath(courseId), { section: "odevler" });
  const { db, profile } = await requirePortalSession();
  if (profile.rol !== "ogretmen") failed(path);
  const baslik = text(form, "baslik");
  const aciklama = text(form, "aciklama");
  const localDate = text(form, "son_teslim");
  if (!baslik || baslik.length > 120 || aciklama.length > 4000 ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(localDate)) failed(path);

  const due = new Date(`${localDate}:00+03:00`);
  if (Number.isNaN(due.getTime())) failed(path);

  const { error } = await db.from("odevler").insert({
    ders_id: courseId, baslik, aciklama, son_teslim: due.toISOString(),
  });
  if (error) failed(path);
  notice(path, "Ödev yayımlandı.");
}

export async function submitAssignment(courseId: string, assignmentId: string, form: FormData) {
  const path = courseHref(coursePath(courseId), { section: "odevler" });
  const { db, user, profile } = await requirePortalSession();
  if (profile.rol !== "ogrenci" || !numericId(assignmentId)) failed(path);

  const icerik = text(form, "icerik");
  const file = form.get("dosya");
  if (!icerik || icerik.length > 8000) failed(path);

  const [assignment, existing] = await Promise.all([
    db.from("odevler").select("id").eq("id", assignmentId).eq("ders_id", courseId).maybeSingle(),
    db.from("teslimler").select("id").eq("odev_id", assignmentId).eq("ogrenci_id", user.id).maybeSingle(),
  ]);
  if (existing.data) notice(path, "Bu ödevi daha önce teslim ettin.", true);
  if (existing.error || assignment.error || !assignment.data) failed(path);

  let dosya_yolu: string | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > uploadLimit) notice(path, "Dosya boyutu en fazla 4 MB olabilir.", true);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
    dosya_yolu = `${user.id}/${assignmentId}/${crypto.randomUUID()}-${safeName || "dosya"}`;
    const { error } = await db.storage.from(bucket).upload(dosya_yolu, file, {
      contentType: "application/octet-stream",
    });
    if (error) notice(path, "Dosya yüklenemedi. Ders kaydını kontrol edip tekrar dene.", true);
  }

  const { error } = await db.from("teslimler").insert({
    odev_id: assignmentId, ogrenci_id: user.id, icerik, dosya_yolu,
  });
  if (error?.code === "23505") notice(path, "Bu ödevi daha önce teslim ettin.", true);
  if (error) failed(path);
  notice(path, "Ödev teslim edildi.");
}

export async function gradeSubmission(courseId: string, submissionId: string, form: FormData) {
  const path = courseHref(coursePath(courseId), { section: "odevler" });
  const { db, profile } = await requirePortalSession();
  const value = text(form, "puan");
  if (profile.rol !== "ogretmen" || !numericId(submissionId)
    || !/^(?:100|[1-9]?\d)$/.test(value)) {
    notice(path, "0 ile 100 arasında bir tam sayı gir.", true);
  }
  const { error } = await db.from("teslimler").update({ puan: Number(value) })
    .eq("id", submissionId).select("id").single();
  if (error) failed(path);
  notice(path, "Puan kaydedildi.");
}

export async function updateRole(userId: string, form: FormData) {
  const path = "/yonetim";
  const { db, user, profile } = await requirePortalSession();
  const role = text(form, "rol");
  if (profile.rol !== "yonetici" || !Object.hasOwn(roleLabels, role)) failed(path);

  const { error } = await db.from("kullanicilar").update({ rol: role as Role })
    .eq("id", userId).select("id").single();
  if (error?.code === "23503") {
    notice(path, "Rolü değiştirmeden önce bu öğretmenin derslerini başka bir öğretmene ata.", true);
  }
  if (error) failed(path);
  notice(user.id === userId ? rolePanels[role as Role].href : path, "Kullanıcı rolü güncellendi.");
}
