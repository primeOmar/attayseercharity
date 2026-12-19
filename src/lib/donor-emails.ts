import "server-only";
import { site } from "@/content/site";
import type { Email } from "@/lib/email";
import { builtIn } from "@/content/localized";
import { defaultLocale, dirOf, intlLocale, localizeHref, type Locale } from "@/i18n/config";

/**
 * Donor emails, sent from the Paystack webhook. Table-free, inline-styled HTML
 * (email clients ignore stylesheets) plus a plain-text alternative.
 */

const C = { green: "#0c5814", deep: "#032206", gold: "#f1b10f", ink: "#0b0a08", body: "#2a2620", muted: "#6b645a", wash: "#eaf0e2", paper: "#fbf8f2" };

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

export const formatMoney = (subunits: number, currency: string, locale: Locale = defaultLocale) =>
  new Intl.NumberFormat(locale === "ar" ? intlLocale.ar : currency === "KES" ? "en-KE" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(subunits / 100);

export const formatDate = (iso: string | null | undefined, locale: Locale = defaultLocale) =>
  iso
    ? new Intl.DateTimeFormat(intlLocale[locale], { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Nairobi" }).format(new Date(iso))
    : "";

/** Absolute link to a public page in the reader's language. */
const pageUrl = (path: string, locale: Locale = defaultLocale) => `${site.url}${localizeHref(path, locale)}`;

interface Block {
  heading: string;
  paragraphs: string[]; // plain text; escaped here
  facts?: [label: string, value: string][];
  cta?: { label: string; href: string };
  footnote?: string;
  /** Large monospace code (sign-in code). */
  code?: string;
  /** Marketing mail: unsubscribe URL (footer link + List-Unsubscribe headers). */
  unsubscribe?: string;
  /** Pre-sanitized rich text from an admin template (inserted after the paragraphs). */
  bodyHtml?: string;
  /** Plain-text twin of bodyHtml for the text part. */
  bodyText?: string;
  /** Inbox preview text. */
  preheader?: string;
  /** Language of the email (sets direction, fonts and footer). Default English. */
  locale?: Locale;
}

export type EmailBlock = Block;

export function renderEmail(to: string, subject: string, b: Block, idempotencyKey?: string): Email {
  return render(to, subject, b, idempotencyKey);
}

function render(to: string, subject: string, b: Block, idempotencyKey?: string): Email {
  const locale = b.locale ?? defaultLocale;
  const ar = locale === "ar";
  const dir = dirOf(locale);
  const words = builtIn(locale).site;
  const L = strings[locale];
  const sans = ar ? "Tahoma,Arial,sans-serif" : "Arial,Helvetica,sans-serif";
  const serif = ar ? "Tahoma,Arial,sans-serif" : "Georgia,'Times New Roman',serif";
  const p = (t: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${C.body}">${esc(t)}</p>`;
  const facts = b.facts?.length
    ? `<div style="margin:24px 0;padding:16px 20px;background:${C.wash};border-radius:12px">${b.facts
        .map(
          ([k, v]) =>
            `<p style="margin:4px 0;font-size:14px;color:${C.muted}">${esc(k)}: <strong style="color:${C.ink};font-weight:600">${esc(v)}</strong></p>`,
        )
        .join("")}</div>`
    : "";
  const cta = b.cta
    ? `<p style="margin:28px 0"><a href="${esc(b.cta.href)}" style="display:inline-block;padding:14px 28px;background:${C.gold};color:${C.ink};font-weight:600;font-size:15px;text-decoration:none;border-radius:999px">${esc(b.cta.label)}</a></p>`
    : "";
  const html = `<!doctype html><html lang="${locale}" dir="${dir}"><body style="margin:0;padding:0;background:${C.paper};font-family:${sans}">
<div dir="${dir}" style="max-width:560px;margin:0 auto;padding:32px 20px;text-align:${ar ? "right" : "left"}">
  <div style="height:4px;border-radius:4px;background:linear-gradient(90deg,#c0321f,${C.gold},${C.green})"></div>
  <p style="margin:24px 0 8px;font-size:12px;letter-spacing:${ar ? 0 : 2}px;text-transform:uppercase;color:${C.green}">${esc(words.name)}</p>
  <h1 style="margin:0 0 20px;font-family:${serif};font-weight:400;font-size:30px;line-height:1.2;color:${C.ink}">${esc(b.heading)}</h1>
  ${b.preheader ? `<div style="display:none;max-height:0;overflow:hidden">${esc(b.preheader)}</div>` : ""}
  ${b.paragraphs.map(p).join("")}
  ${b.bodyHtml ? `<div style="font-size:16px;line-height:1.6;color:${C.body}">${b.bodyHtml}</div>` : ""}
  ${facts}
  ${b.code ? `<p dir="ltr" style="margin:4px 0 24px;text-align:${ar ? "right" : "left"};font-family:Menlo,Consolas,monospace;font-size:30px;letter-spacing:8px;color:${C.ink}">${esc(b.code)}</p>` : ""}
  ${cta}
  ${b.footnote ? `<p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:${C.muted}">${esc(b.footnote)}</p>` : ""}
  <hr style="margin:32px 0 16px;border:0;border-top:1px solid #ddd6c8">
  <p style="margin:0;font-size:12px;line-height:1.6;color:${C.muted}">${esc(words.name)} · ${esc(words.address)}<br>
  <span dir="ltr">${esc(site.contact.email)} · ${esc(site.contact.phone)}</span>${
    b.unsubscribe ? `<br><a href="${esc(b.unsubscribe)}" style="color:${C.muted}">${esc(L.unsubscribe)}</a>` : ""
  }</p>
</div></body></html>`;
  const text = [
    b.heading,
    "",
    b.paragraphs.join("\n\n"),
    ...(b.bodyText ? ["", b.bodyText] : []),
    ...(b.facts?.length ? ["", ...b.facts.map(([k, v]) => `${k}: ${v}`)] : []),
    ...(b.code ? ["", L.yourCode(b.code)] : []),
    ...(b.cta ? ["", `${b.cta.label}: ${b.cta.href}`] : []),
    ...(b.footnote ? ["", b.footnote] : []),
    "",
    "—",
    words.name,
    `${site.contact.email} · ${site.contact.phone}`,
    ...(b.unsubscribe ? ["", `${L.unsubscribeShort}: ${b.unsubscribe}`] : []),
  ].join("\n");
  // RFC 8058 one-click unsubscribe (Gmail/Yahoo bulk-sender requirement).
  // The footer link opens the confirmation page; mail clients POST to the API twin.
  const oneClick = b.unsubscribe ? b.unsubscribe.replace("/unsubscribe?", "/api/unsubscribe?") : undefined;
  const headers = oneClick
    ? { "List-Unsubscribe": `<${oneClick}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
    : undefined;
  return { to, subject, html, text, idempotencyKey, replyTo: site.contact.email, headers };
}

/* ---------------------------------------------------------------- */
/* Wording, per language. Arabic is a draft for the foundation to review. */
/* ---------------------------------------------------------------- */

type Facts = [label: string, value: string][];
type Opt<T> = T & { locale?: Locale };

const en = {
  unsubscribe: "Unsubscribe from these emails",
  unsubscribeShort: "Unsubscribe",
  yourCode: (c: string) => `Your code: ${c}`,
  hello: (first?: string) => (first ? `Dear ${first},` : "Dear friend,"),
  f: { amount: "Amount", reference: "Reference", monthly: "Monthly gift", next: "Next gift", date: "Date", when: "When", event: "Event", where: "Where", people: "People" },
  oneTimeThanks: {
    subject: "Thank you for your gift",
    heading: "Thank you for your gift.",
    body: (amount: string, dest: string) =>
      `Your gift of ${amount} has been received and will go to ${dest}. Every contribution helps us create opportunities and transform communities.`,
    receipt: "Paystack has also emailed you a payment receipt for your records.",
    cta: "See our impact",
  },
  monthlyWelcome: {
    subject: "Your monthly gift is set up — thank you",
    heading: "Welcome to monthly giving.",
    body: (amount: string) =>
      `Thank you for choosing to give ${amount} every month. Regular support lets us plan ahead — keeping learners in school and families supported all year round.`,
    next: "We’ll email you a few days before each gift is taken, and a thank-you once it’s received.",
    cta: "Manage my gift",
    manageNote: "Use “Manage my gift” any time to update your card or cancel. That link expires after a while — reply to this email if you need a new one.",
    replyNote: (email: string) => `To update your card or stop your gift, just reply to this email or write to ${email}.`,
  },
  monthlyReminder: {
    subject: (amount: string) => `Reminder: your monthly gift of ${amount} is coming up`,
    heading: "Your next monthly gift.",
    body: (amount: string, date: string) =>
      `Just a reminder that your monthly gift of ${amount} will be taken${date ? ` on ${date}` : " in the next few days"}. Thank you for standing with us month after month.`,
    nothing: "Nothing for you to do. If you need to update your card or pause your support, you can do that below.",
    cta: "Manage my gift",
    replyNote: (email: string) => `To change or stop your gift, reply to this email or write to ${email}.`,
  },
  monthlyThanks: {
    subject: "Thank you — your monthly gift was received",
    heading: "Thank you, again.",
    body: (amount: string) =>
      `This month’s gift of ${amount} has been received. Your steady support makes a lasting difference in Nakuru, Naivasha and beyond.`,
    cta: "See what your support does",
  },
  paymentFailed: {
    subject: "Your monthly gift didn’t go through",
    heading: "We couldn’t take this month’s gift.",
    body: (amount: string) =>
      `We tried to collect your monthly gift of ${amount}, but the payment didn’t go through — often because a card has expired or been replaced. No money was taken.`,
    manage: "You can update your card in a minute using the button below.",
    reply: "Reply to this email and we’ll help you update your details.",
    cta: "Update my card",
  },
  monthlyStopped: {
    subject: "Your monthly gift has been stopped",
    heading: "Your monthly gift has stopped.",
    body: (amount: string) => `As requested, your monthly gift of ${amount} has been cancelled and no further payments will be taken.`,
    thanks: "Thank you for everything you’ve given. You’re always welcome back — and if this wasn’t intended, just reply and we’ll help.",
    cta: "Give again",
  },
  signIn: {
    subjectNew: "Confirm your email to create your donor account",
    subject: "Your sign-in link",
    headingNew: "Confirm your email.",
    heading: "Sign in to your donor account.",
    bodyNew: "Welcome! Confirm this is your email address to finish creating your Attayseer donor account.",
    body: "Use the button below to sign in. It works once and expires in one hour.",
    code: "Or enter this code on the sign-in page:",
    ctaNew: "Confirm and continue",
    cta: "Sign in",
    footnote: "If you didn’t ask for this, you can ignore this email — no account changes will be made.",
  },
  newProject: {
    subject: (title: string) => `New project: ${title}`,
    intro: "We’ve just launched a new project and wanted you to be among the first to know.",
    cta: "Contribute to this project",
    more: (url: string) => `Read more about it: ${url}`,
  },
  nudge: {
    subject: "Here’s what your support is building",
    heading: "A quick update from the field.",
    body: "Thank you for giving with us before. Here’s what we’re working on now — if you’re able to give again, every contribution goes straight to the work.",
    cta: "Give again",
  },
  volunteerReceived: {
    subject: "We’ve received your volunteer application",
    heading: "Thank you for offering your time.",
    body: "We’ve received your application to volunteer with the foundation. Our team reviews every application personally and will contact you about suitable opportunities.",
    reply: "If anything changes in the meantime, just reply to this email.",
  },
  volunteerApproved: {
    subject: "Welcome to the volunteer team",
    heading: "Welcome aboard.",
    withProgram: (program: string) =>
      `Your volunteer application has been approved, and you’ll be working with our ${program} programme. We’ll be in touch shortly with next steps.`,
    body: "Your volunteer application has been approved. We’ll be in touch shortly with next steps and the first activities you can join.",
  },
  eventRegistered: {
    subject: (event: string) => `You’re registered: ${event}`,
    heading: "You’re on the list.",
    body: (event: string) => `Thank you for registering for ${event}. We look forward to seeing you.`,
    cta: "Event details",
    footnote: "Can’t make it any more? Reply to this email so we can offer your place to someone else.",
  },
};

const ar: typeof en = {
  unsubscribe: "إلغاء الاشتراك في هذه الرسائل",
  unsubscribeShort: "إلغاء الاشتراك",
  yourCode: (c) => `رمزك: ${c}`,
  hello: (first) => (first ? `عزيزي/عزيزتي ${first}،` : "صديقنا العزيز،"),
  f: { amount: "المبلغ", reference: "المرجع", monthly: "التبرع الشهري", next: "التبرع القادم", date: "التاريخ", when: "الموعد", event: "الفعالية", where: "المكان", people: "عدد الأشخاص" },
  oneTimeThanks: {
    subject: "شكراً لتبرعك",
    heading: "شكراً لتبرعك.",
    body: (amount, dest) => `استلمنا تبرعك بمبلغ ${amount}، وسيذهب إلى ${dest}. كل مساهمة تساعدنا على صنع الفرص وتغيير المجتمعات.`,
    receipt: "وقد أرسلت إليك Paystack أيضاً إيصال الدفع للاحتفاظ به.",
    cta: "اطّلع على أثرنا",
  },
  monthlyWelcome: {
    subject: "تم إعداد تبرعك الشهري — شكراً لك",
    heading: "أهلاً بك في العطاء الشهري.",
    body: (amount) => `شكراً لاختيارك التبرع بمبلغ ${amount} كل شهر. الدعم المنتظم يتيح لنا التخطيط للمستقبل — فيبقى الطلاب في مدارسهم وتجد الأسر الدعم طوال العام.`,
    next: "سنراسلك قبل أيام من خصم كل تبرع، ونرسل إليك رسالة شكر عند استلامه.",
    cta: "إدارة تبرعي",
    manageNote: "استخدم زر «إدارة تبرعي» في أي وقت لتحديث بطاقتك أو الإلغاء. تنتهي صلاحية هذا الرابط بعد مدة — ردّ على هذه الرسالة إن احتجت رابطاً جديداً.",
    replyNote: (email) => `لتحديث بطاقتك أو إيقاف تبرعك، ما عليك إلا الرد على هذه الرسالة أو مراسلتنا على ${email}.`,
  },
  monthlyReminder: {
    subject: (amount) => `تذكير: موعد تبرعك الشهري بمبلغ ${amount} يقترب`,
    heading: "تبرعك الشهري القادم.",
    body: (amount, date) => `نذكّرك بأن تبرعك الشهري بمبلغ ${amount} سيُخصم ${date ? `في ${date}` : "خلال الأيام القليلة القادمة"}. شكراً لوقوفك معنا شهراً بعد شهر.`,
    nothing: "لا يلزمك فعل شيء. وإن أردت تحديث بطاقتك أو إيقاف دعمك مؤقتاً، يمكنك ذلك من الزر أدناه.",
    cta: "إدارة تبرعي",
    replyNote: (email) => `لتغيير تبرعك أو إيقافه، ردّ على هذه الرسالة أو راسلنا على ${email}.`,
  },
  monthlyThanks: {
    subject: "شكراً لك — استلمنا تبرعك الشهري",
    heading: "شكراً لك مرة أخرى.",
    body: (amount) => `استلمنا تبرع هذا الشهر بمبلغ ${amount}. دعمك الثابت يصنع فرقاً دائماً في ناكورو ونيفاشا وما حولهما.`,
    cta: "اطّلع على أثر دعمك",
  },
  paymentFailed: {
    subject: "لم يتم تحصيل تبرعك الشهري",
    heading: "تعذّر تحصيل تبرع هذا الشهر.",
    body: (amount) => `حاولنا تحصيل تبرعك الشهري بمبلغ ${amount}، لكن عملية الدفع لم تتم — وغالباً ما يكون السبب انتهاء صلاحية البطاقة أو استبدالها. لم يُخصم أي مبلغ.`,
    manage: "يمكنك تحديث بطاقتك خلال دقيقة من الزر أدناه.",
    reply: "ردّ على هذه الرسالة وسنساعدك في تحديث بياناتك.",
    cta: "تحديث بطاقتي",
  },
  monthlyStopped: {
    subject: "تم إيقاف تبرعك الشهري",
    heading: "توقّف تبرعك الشهري.",
    body: (amount) => `بناءً على طلبك، أُلغي تبرعك الشهري بمبلغ ${amount} ولن تُخصم أي دفعات أخرى.`,
    thanks: "شكراً لكل ما قدّمته. أنت مرحّب بك دائماً — وإن لم يكن هذا مقصوداً، ردّ على الرسالة وسنساعدك.",
    cta: "تبرّع مجدداً",
  },
  signIn: {
    subjectNew: "أكّد بريدك الإلكتروني لإنشاء حساب المتبرع",
    subject: "رابط تسجيل الدخول",
    headingNew: "أكّد بريدك الإلكتروني.",
    heading: "سجّل الدخول إلى حساب المتبرع.",
    bodyNew: "أهلاً بك! أكّد أن هذا بريدك الإلكتروني لإكمال إنشاء حسابك كمتبرع لدى مؤسسة التيسير.",
    body: "استخدم الزر أدناه لتسجيل الدخول. يعمل مرة واحدة وتنتهي صلاحيته بعد ساعة.",
    code: "أو أدخل هذا الرمز في صفحة تسجيل الدخول:",
    ctaNew: "تأكيد ومتابعة",
    cta: "تسجيل الدخول",
    footnote: "إن لم تطلب ذلك، يمكنك تجاهل هذه الرسالة — لن يتغيّر شيء في أي حساب.",
  },
  newProject: {
    subject: (title) => `مشروع جديد: ${title}`,
    intro: "أطلقنا للتوّ مشروعاً جديداً وأردنا أن تكون من أوائل من يعرفون به.",
    cta: "ساهم في هذا المشروع",
    more: (url) => `اقرأ المزيد عنه: ${url}`,
  },
  nudge: {
    subject: "هذا ما يبنيه دعمك",
    heading: "تحديث سريع من الميدان.",
    body: "شكراً لعطائك معنا من قبل. هذا ما نعمل عليه الآن — وإن استطعت التبرع مجدداً، فكل مساهمة تذهب مباشرة إلى العمل.",
    cta: "تبرّع مجدداً",
  },
  volunteerReceived: {
    subject: "استلمنا طلب التطوع الخاص بك",
    heading: "شكراً لتقديم وقتك.",
    body: "استلمنا طلبك للتطوع مع المؤسسة. يراجع فريقنا كل طلب بنفسه، وسنتواصل معك بشأن الفرص المناسبة.",
    reply: "وإن تغيّر شيء في هذه الأثناء، ما عليك إلا الرد على هذه الرسالة.",
  },
  volunteerApproved: {
    subject: "أهلاً بك في فريق المتطوعين",
    heading: "أهلاً بك معنا.",
    withProgram: (program) => `تمت الموافقة على طلب التطوع الخاص بك، وستعمل مع برنامج ${program}. سنتواصل معك قريباً بالخطوات التالية.`,
    body: "تمت الموافقة على طلب التطوع الخاص بك. سنتواصل معك قريباً بالخطوات التالية وأول الأنشطة التي يمكنك المشاركة فيها.",
  },
  eventRegistered: {
    subject: (event) => `تم تسجيلك: ${event}`,
    heading: "اسمك على القائمة.",
    body: (event) => `شكراً لتسجيلك في ${event}. نتطلع إلى لقائك.`,
    cta: "تفاصيل الفعالية",
    footnote: "لن تتمكن من الحضور؟ ردّ على هذه الرسالة لنمنح مكانك لشخص آخر.",
  },
};

const strings: Record<Locale, typeof en> = { en, ar };

const hello = (locale: Locale, name?: string | null) => strings[locale].hello(name?.split(" ")[0] || undefined);

export const donorEmails = {
  oneTimeThanks(o: Opt<{ to: string; name?: string | null; amount: string; destination: string; reference: string }>) {
    const l = o.locale ?? defaultLocale;
    const t = strings[l];
    return render(o.to, t.oneTimeThanks.subject, {
      locale: l,
      heading: t.oneTimeThanks.heading,
      paragraphs: [hello(l, o.name), t.oneTimeThanks.body(o.amount, o.destination), t.oneTimeThanks.receipt],
      facts: [[t.f.amount, o.amount], [t.f.reference, o.reference]],
      cta: { label: t.oneTimeThanks.cta, href: pageUrl("/impact", l) },
    }, `thanks-${o.reference}`);
  },

  monthlyWelcome(o: Opt<{ to: string; name?: string | null; amount: string; nextDate: string; manageLink?: string | null; code: string }>) {
    const l = o.locale ?? defaultLocale;
    const t = strings[l];
    return render(o.to, t.monthlyWelcome.subject, {
      locale: l,
      heading: t.monthlyWelcome.heading,
      paragraphs: [hello(l, o.name), t.monthlyWelcome.body(o.amount), t.monthlyWelcome.next],
      facts: [[t.f.monthly, o.amount], ...(o.nextDate ? ([[t.f.next, o.nextDate]] as Facts) : [])],
      cta: o.manageLink ? { label: t.monthlyWelcome.cta, href: o.manageLink } : undefined,
      footnote: o.manageLink ? t.monthlyWelcome.manageNote : t.monthlyWelcome.replyNote(site.contact.email),
    }, `welcome-${o.code}`);
  },

  monthlyReminder(o: Opt<{ to: string; name?: string | null; amount: string; date: string; manageLink?: string | null; code: string }>) {
    const l = o.locale ?? defaultLocale;
    const t = strings[l];
    return render(o.to, t.monthlyReminder.subject(o.amount), {
      locale: l,
      heading: t.monthlyReminder.heading,
      paragraphs: [hello(l, o.name), t.monthlyReminder.body(o.amount, o.date), t.monthlyReminder.nothing],
      facts: [[t.f.amount, o.amount], ...(o.date ? ([[t.f.date, o.date]] as Facts) : [])],
      cta: o.manageLink ? { label: t.monthlyReminder.cta, href: o.manageLink } : undefined,
      footnote: o.manageLink ? undefined : t.monthlyReminder.replyNote(site.contact.email),
    }, `reminder-${o.code}-${o.date}`);
  },

  monthlyThanks(o: Opt<{ to: string; name?: string | null; amount: string; reference: string }>) {
    const l = o.locale ?? defaultLocale;
    const t = strings[l];
    return render(o.to, t.monthlyThanks.subject, {
      locale: l,
      heading: t.monthlyThanks.heading,
      paragraphs: [hello(l, o.name), t.monthlyThanks.body(o.amount)],
      facts: [[t.f.amount, o.amount], [t.f.reference, o.reference]],
      cta: { label: t.monthlyThanks.cta, href: pageUrl("/impact", l) },
    }, `monthly-thanks-${o.reference}`);
  },

  paymentFailed(o: Opt<{ to: string; name?: string | null; amount: string; manageLink?: string | null; key: string }>) {
    const l = o.locale ?? defaultLocale;
    const t = strings[l];
    return render(o.to, t.paymentFailed.subject, {
      locale: l,
      heading: t.paymentFailed.heading,
      paragraphs: [hello(l, o.name), t.paymentFailed.body(o.amount), o.manageLink ? t.paymentFailed.manage : t.paymentFailed.reply],
      cta: o.manageLink ? { label: t.paymentFailed.cta, href: o.manageLink } : undefined,
    }, `failed-${o.key}`);
  },

  monthlyStopped(o: Opt<{ to: string; name?: string | null; amount: string; code: string }>) {
    const l = o.locale ?? defaultLocale;
    const t = strings[l];
    return render(o.to, t.monthlyStopped.subject, {
      locale: l,
      heading: t.monthlyStopped.heading,
      paragraphs: [hello(l, o.name), t.monthlyStopped.body(o.amount), t.monthlyStopped.thanks],
      cta: { label: t.monthlyStopped.cta, href: `${pageUrl("/donate", l)}#give` },
    }, `stopped-${o.code}`);
  },

  /** To the foundation's team: always English. */
  teamNotice(o: { to: string; amount: string; donor: string; kind: string; destination: string; reference: string; locale?: Locale }) {
    return render(o.to, `New gift: ${o.amount} (${o.kind})`, {
      heading: `New ${o.kind} gift received.`,
      paragraphs: [`${o.donor} gave ${o.amount}, directed to ${o.destination}.`],
      facts: [
        ["Amount", o.amount],
        ["Type", o.kind],
        ["Donor", o.donor],
        ["Reference", o.reference],
        ...(o.locale && o.locale !== defaultLocale ? ([["Site language", "Arabic"]] as Facts) : []),
      ],
      footnote: "Full details are in the Paystack dashboard.",
    }, `team-${o.reference}`);
  },
};

/* ---------------------------------------------------------------- */
/* Donor account emails                                              */
/* ---------------------------------------------------------------- */

export const accountEmails = {
  signIn(o: Opt<{ to: string; link: string; code: string; isNew: boolean }>) {
    const l = o.locale ?? defaultLocale;
    const t = strings[l].signIn;
    return render(o.to, o.isNew ? t.subjectNew : t.subject, {
      locale: l,
      heading: o.isNew ? t.headingNew : t.heading,
      paragraphs: [o.isNew ? t.bodyNew : t.body, t.code],
      code: o.code,
      cta: { label: o.isNew ? t.ctaNew : t.cta, href: o.link },
      footnote: t.footnote,
    });
  },

  newProject(o: Opt<{
    to: string;
    name?: string | null;
    title: string;
    summary: string;
    when?: string | null;
    projectUrl: string;
    giveUrl: string;
    unsubscribe: string;
    key: string;
  }>) {
    const l = o.locale ?? defaultLocale;
    const t = strings[l];
    return render(o.to, t.newProject.subject(o.title), {
      locale: l,
      heading: o.title,
      paragraphs: [hello(l, o.name), t.newProject.intro, o.summary],
      facts: o.when ? [[t.f.when, o.when]] : undefined,
      cta: { label: t.newProject.cta, href: o.giveUrl },
      footnote: t.newProject.more(o.projectUrl),
      unsubscribe: o.unsubscribe,
    }, `project-${o.key}`);
  },

  nudge(o: Opt<{
    to: string;
    name?: string | null;
    projects: { title: string; url: string }[];
    giveUrl: string;
    unsubscribe: string;
    key: string;
  }>) {
    const l = o.locale ?? defaultLocale;
    const t = strings[l];
    return render(o.to, t.nudge.subject, {
      locale: l,
      heading: t.nudge.heading,
      paragraphs: [hello(l, o.name), t.nudge.body, ...o.projects.map((p) => `• ${p.title} — ${p.url}`)],
      cta: { label: t.nudge.cta, href: o.giveUrl },
      unsubscribe: o.unsubscribe,
    }, `nudge-${o.key}`);
  },
};

/** Volunteer and event emails. */
export const opsEmails = {
  volunteerReceived: ({ to, name, locale = defaultLocale }: Opt<{ to: string; name: string }>) => {
    const t = strings[locale];
    return render(to, t.volunteerReceived.subject, {
      locale,
      heading: t.volunteerReceived.heading,
      paragraphs: [hello(locale, name), t.volunteerReceived.body, t.volunteerReceived.reply],
    });
  },
  volunteerApproved: ({ to, name, program, locale = defaultLocale }: Opt<{ to: string; name: string; program?: string | null }>) => {
    const t = strings[locale];
    return render(to, t.volunteerApproved.subject, {
      locale,
      heading: t.volunteerApproved.heading,
      paragraphs: [hello(locale, name), program ? t.volunteerApproved.withProgram(program) : t.volunteerApproved.body],
    });
  },
  eventRegistered: ({ to, name, event, when, where, guests, url, locale = defaultLocale }: Opt<{ to: string; name: string; event: string; when: string; where: string; guests: number; url: string }>) => {
    const t = strings[locale];
    return render(to, t.eventRegistered.subject(event), {
      locale,
      heading: t.eventRegistered.heading,
      paragraphs: [hello(locale, name), t.eventRegistered.body(event)],
      facts: [
        [t.f.event, event],
        [t.f.when, when],
        [t.f.where, where],
        [t.f.people, String(guests)],
      ],
      cta: { label: t.eventRegistered.cta, href: url },
      footnote: t.eventRegistered.footnote,
    });
  },
};
