import { images } from "./images";

/**
 * Arabic alt text for the built-in photo library (draft for the foundation to
 * review). Applied on Arabic pages wherever a built-in photo still carries its
 * original English description; alt text written by editors is left alone.
 */
const ar: Record<keyof typeof images, string> = {
  heroSchoolWalk: "مجموعة من تلاميذ المدارس يحملون حقائبهم وأوعية الماء ويسيرون معاً عبر سهل جاف",
  heroWaterWalk: "نساء وأطفال يسيرون على طريق من التراب الأحمر حاملين أوعية ماء صفراء",
  heroSmile: "فتاة مبتسمة تصفّق بين جمع من النساء والأطفال",
  causeEducation: "معلّم شاب يقرأ من كتاب في فصل دراسي ممتلئ بالطلاب",
  causeHealthcare: "أم مبتسمة تجلس بجانب ابنها الصغير",
  causeFood: "كفّان تتركان الحبوب تنساب بين الأصابع",
  causeWater: "أطفال يقفون بجانب مضخة ماء يدوية في قرية خضراء",
  causeEmergency: "امرأة تحمل طفلاً على ظهرها بجانب منزل تقليدي",
  causeFamily: "أم تضم رضيعها إليها واقفة بجانب شجرة",
  causeCommunity: "جمع من النساء بأغطية رأس وأثواب ملوّنة",
  volunteers: "ثلاثة متطوعين بقمصان صفراء متطابقة يقفون معاً",
  storyFarming: "امرأة مبتسمة بغطاء رأس مزخرف تعتني بمحاصيل صغيرة بيديها",
  storyDoorway: "طفل صغير بقميص مخطط يطلّ من باب خشبي",
  storyBooks: "تلميذات مبتسمات بأغطية رأس زرقاء يرفعن دفاترهن",
  storyBoy: "صبي ضاحك بسترة صفراء يستند إلى جدار أحمر",
  stepDonate: "امرأتان بزي تقليدي تسيران يداً بيد",
  stepAllocate: "فريق يجتمع بجانب مركبة وأنابيب ممددة وقت الغروب",
  stepImplement: "عمّال زراعيون يزرعون المحاصيل في صفوف طويلة من التربة المحروثة حديثاً",
  stepVerify: "معلّم يشرح للطلاب في فصل دراسي",
  stepReport: "امرأتان بثياب زرقاء تقرآن معاً",
  ctaChildren: "جمع من الأطفال الضاحكين يقتربون من الكاميرا",
};

const bySrc = new Map(
  (Object.keys(images) as (keyof typeof images)[]).map((k) => [images[k].src, { en: images[k].alt, ar: ar[k] }]),
);

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** Deep copy of plain content with built-in photos described in Arabic. */
export function withArabicAlts<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withArabicAlts) as T;
  if (!isObj(value)) return value;
  if (typeof value.src === "string" && typeof value.alt === "string") {
    const known = bySrc.get(value.src);
    if (known && value.alt === known.en) return { ...value, alt: known.ar } as T;
  }
  let changed = false;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = withArabicAlts(v);
    if (out[k] !== v) changed = true;
  }
  return (changed ? out : value) as T;
}
