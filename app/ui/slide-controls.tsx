"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getSlideType, maxSlideBytes, slideMimeTypes, slidesBucket, type CourseSlide } from "@/lib/course-materials";
import { createClient } from "@/lib/supabase/client";

export function SlideUpload({ weekId }: { weekId: number }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [filename, setFilename] = useState("");
  const [status, setStatus] = useState("");
  const router = useRouter();

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setStatus("");
    const form = event.currentTarget;
    const file = new FormData(form).get("slayt");
    if (!(file instanceof File) || file.size === 0) {
      setError("Yüklemek için bir dosya seç.");
      return;
    }

    const type = getSlideType(file.name);
    if (!type) {
      setError("PDF, PPT veya PPTX dosyası seç.");
      return;
    }

    if (file.size > maxSlideBytes) {
      setError("Dosya boyutu en fazla 20 MB olabilir.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const db = createClient();
      const { data: { user } } = await db.auth.getUser();
      if (!user) {
        setError("Oturumun sona erdi. Yeniden giriş yap.");
        return;
      }

      const path = `${weekId}/${user.id}/${crypto.randomUUID()}.${type}`;
      const bucket = db.storage.from(slidesBucket);
      const { error: uploadError } = await bucket.upload(path, file, {
        contentType: slideMimeTypes[type],
        upsert: false,
      });
      if (uploadError) {
        setError("Slayt yüklenemedi. Dosyayı ve ders yetkini kontrol et.");
        return;
      }

      const label = file.name.length > 180 ? `${file.name.slice(0, 173)}….${type}` : file.name;
      const { error: saveError } = await db.from("ders_slaytlari").insert({
        hafta_id: weekId, dosya_adi: label, dosya_yolu: path,
      });
      if (saveError) {
        await bucket.remove([path]);
        setError("Slayt kaydedilemedi. Bu haftayı yenileyip yeniden dene.");
        return;
      }

      form.reset();
      setFilename("");
      setStatus("Slayt haftaya eklendi.");
      router.refresh();
    } catch {
      setError("Bağlantı kesildi. Bu haftayı yenileyip yükleme sonucunu kontrol et.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="portal-form weekly-upload" onSubmit={upload}>
      <label className="weekly-picker">
        <span>Slayt dosyası</span>
        <input type="file" name="slayt" accept=".pdf,.ppt,.pptx" aria-label="Slayt dosyası"
          required disabled={busy} onChange={(event) => setFilename(event.target.files?.[0]?.name ?? "")} />
        <span className="weekly-file-trigger" aria-hidden="true">Dosya seç</span>
        <span className="portal-meta" aria-live="polite">{filename || "Dosya seçilmedi"}</span>
      </label>
      <p className="portal-meta">PDF, PPT veya PPTX · En fazla 20 MB</p>
      <button disabled={busy}>{busy ? "Yükleniyor…" : "Slayt yükle"}</button>
      <p className="weekly-error" role="alert">{error}</p>
      <p className="portal-meta weekly-status" role="status">{status}</p>
    </form>
  );
}

export function SlideDownload({ slide }: { slide: CourseSlide }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function download() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const db = createClient();
      const { data, error: downloadError } = await db.storage.from(slidesBucket).download(slide.dosya_yolu);
      if (downloadError) throw downloadError;
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = slide.dosya_adi;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Slayt indirilemedi. Ders erişimini kontrol et.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="weekly-file">
      <span className="weekly-filetype" aria-hidden="true">{getSlideType(slide.dosya_adi)?.toUpperCase() ?? "DOSYA"}</span>
      <span className="weekly-filename">{slide.dosya_adi}</span>
      <button type="button" className="portal-link" onClick={download} disabled={busy} aria-label={`${slide.dosya_adi} dosyasını indir`}>
        {busy ? "İndiriliyor…" : "İndir ↓"}
      </button>
      <p className="weekly-error" role="alert">{error}</p>
    </li>
  );
}
