export const slidesBucket = "ders-slaytlari";
export const maxSlideBytes = 20 * 1024 * 1024;

export const slideMimeTypes = {
  pdf: "application/pdf",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
} as const;

export type CourseSlide = {
  id: number;
  dosya_adi: string;
  dosya_yolu: string;
};

export function getSlideType(name: string) {
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  return Object.hasOwn(slideMimeTypes, extension)
    ? extension as keyof typeof slideMimeTypes
    : null;
}
