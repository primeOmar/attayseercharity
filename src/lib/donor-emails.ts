import "server-only";
import { site } from "@/content/site";
import type { Email } from "@/lib/email";

/**
 * Donor emails, sent from the Paystack webhook. Table-free, inline-styled HTML
 * (email clients ignore stylesheets) plus a plain-text alternative.
 */

const C = { green: "#0c5814", deep: "#032206", gold: "#f1b10f", ink: "#0b0a08", body: "#2a2620", muted: "#6b645a", wash: "#eaf0e2", paper: "#fbf8f2" };

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

export const formatMoney = (subunits: number, currency: string) =>
  new Intl.NumberFormat(currency === "KES" ? "en-KE" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(subunits / 100);

export const formatDate = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Nairobi" }).format(new Date(iso)) : "";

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
}

export type EmailBlock = Block;

export function renderEmail(to: string, subject: string, b: Block, idempotencyKey?: string): Email {
  return render(to, subject, b, idempotencyKey);
}

function render(to: string, subject: string, b: Block, idempotencyKey?: string): Email {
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
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:${C.paper};font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
  <div style="height:4px;border-radius:4px;background:linear-gradient(90deg,#c0321f,${C.gold},${C.green})"></div>
  <p style="margin:24px 0 8px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${C.green}">${esc(site.name)}</p>
  <h1 style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-weight:400;font-size:30px;line-height:1.2;color:${C.ink}">${esc(b.heading)}</h1>
  ${b.preheader ? `<div style="display:none;max-height:0;overflow:hidden">${esc(b.preheader)}</div>` : ""}
  ${b.paragraphs.map(p).join("")}
  ${b.bodyHtml ? `<div style="font-size:16px;line-height:1.6;color:${C.body}">${b.bodyHtml}</div>` : ""}
  ${facts}
  ${b.code ? `<p style="margin:4px 0 24px;font-family:Menlo,Consolas,monospace;font-size:30px;letter-spacing:8px;color:${C.ink}">${esc(b.code)}</p>` : ""}
  ${cta}
  ${b.footnote ? `<p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:${C.muted}">${esc(b.footnote)}</p>` : ""}
  <hr style="margin:32px 0 16px;border:0;border-top:1px solid #ddd6c8">
  <p style="margin:0;font-size:12px;line-height:1.6;color:${C.muted}">${esc(site.name)} · ${esc(site.contact.address)}<br>
  ${esc(site.contact.email)} · ${esc(site.contact.phone)}${
    b.unsubscribe ? `<br><a href="${esc(b.unsubscribe)}" style="color:${C.muted}">Unsubscribe from these emails</a>` : ""
  }</p>
</div></body></html>`;
  const text = [
    b.heading,
    "",
    b.paragraphs.join("\n\n"),
    ...(b.bodyText ? ["", b.bodyText] : []),
    ...(b.facts?.length ? ["", ...b.facts.map(([k, v]) => `${k}: ${v}`)] : []),
    ...(b.code ? ["", `Your code: ${b.code}`] : []),
    ...(b.cta ? ["", `${b.cta.label}: ${b.cta.href}`] : []),
    ...(b.footnote ? ["", b.footnote] : []),
    "",
    "—",
    site.name,
    `${site.contact.email} · ${site.contact.phone}`,
    ...(b.unsubscribe ? ["", `Unsubscribe: ${b.unsubscribe}`] : []),
  ].join("\n");
  // RFC 8058 one-click unsubscribe (Gmail/Yahoo bulk-sender requirement).
  // The footer link opens the confirmation page; mail clients POST to the API twin.
  const oneClick = b.unsubscribe ? b.unsubscribe.replace("/unsubscribe?", "/api/unsubscribe?") : undefined;
  const headers = oneClick
    ? { "List-Unsubscribe": `<${oneClick}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
    : undefined;
  return { to, subject, html, text, idempotencyKey, replyTo: site.contact.email, headers };
}

const hello = (name?: string | null) => (name ? `Dear ${name.split(" ")[0]},` : "Dear friend,");

export const donorEmails = {
  oneTimeThanks(o: { to: string; name?: string | null; amount: string; destination: string; reference: string }) {
    return render(o.to, "Thank you for your gift", {
      heading: "Thank you for your gift.",
      paragraphs: [
        hello(o.name),
        `Your gift of ${o.amount} has been received and will go to ${o.destination}. Every contribution helps us create opportunities and transform communities.`,
        "Paystack has also emailed you a payment receipt for your records.",
      ],
      facts: [["Amount", o.amount], ["Reference", o.reference]],
      cta: { label: "See our impact", href: `${site.url}/impact` },
    }, `thanks-${o.reference}`);
  },

  monthlyWelcome(o: { to: string; name?: string | null; amount: string; nextDate: string; manageLink?: string | null; code: string }) {
    return render(o.to, "Your monthly gift is set up — thank you", {
      heading: "Welcome to monthly giving.",
      paragraphs: [
        hello(o.name),
        `Thank you for choosing to give ${o.amount} every month. Regular support lets us plan ahead — keeping learners in school and families supported all year round.`,
        "We’ll email you a few days before each gift is taken, and a thank-you once it’s received.",
      ],
      facts: [["Monthly gift", o.amount], ...(o.nextDate ? ([["Next gift", o.nextDate]] as [string, string][]) : [])],
      cta: o.manageLink ? { label: "Manage my gift", href: o.manageLink } : undefined,
      footnote: o.manageLink
        ? "Use “Manage my gift” any time to update your card or cancel. That link expires after a while — reply to this email if you need a new one."
        : `To update your card or stop your gift, just reply to this email or write to ${site.contact.email}.`,
    }, `welcome-${o.code}`);
  },

  monthlyReminder(o: { to: string; name?: string | null; amount: string; date: string; manageLink?: string | null; code: string }) {
    return render(o.to, `Reminder: your monthly gift of ${o.amount} is coming up`, {
      heading: "Your next monthly gift.",
      paragraphs: [
        hello(o.name),
        `Just a reminder that your monthly gift of ${o.amount} will be taken${o.date ? ` on ${o.date}` : " in the next few days"}. Thank you for standing with us month after month.`,
        "Nothing for you to do. If you need to update your card or pause your support, you can do that below.",
      ],
      facts: [["Amount", o.amount], ...(o.date ? ([["Date", o.date]] as [string, string][]) : [])],
      cta: o.manageLink ? { label: "Manage my gift", href: o.manageLink } : undefined,
      footnote: o.manageLink ? undefined : `To change or stop your gift, reply to this email or write to ${site.contact.email}.`,
    }, `reminder-${o.code}-${o.date}`);
  },

  monthlyThanks(o: { to: string; name?: string | null; amount: string; reference: string }) {
    return render(o.to, "Thank you — your monthly gift was received", {
      heading: "Thank you, again.",
      paragraphs: [
        hello(o.name),
        `This month’s gift of ${o.amount} has been received. Your steady support makes a lasting difference in Nakuru, Naivasha and beyond.`,
      ],
      facts: [["Amount", o.amount], ["Reference", o.reference]],
      cta: { label: "See what your support does", href: `${site.url}/impact` },
    }, `monthly-thanks-${o.reference}`);
  },

  paymentFailed(o: { to: string; name?: string | null; amount: string; manageLink?: string | null; key: string }) {
    return render(o.to, "Your monthly gift didn’t go through", {
      heading: "We couldn’t take this month’s gift.",
      paragraphs: [
        hello(o.name),
        `We tried to collect your monthly gift of ${o.amount}, but the payment didn’t go through — often because a card has expired or been replaced. No money was taken.`,
        o.manageLink ? "You can update your card in a minute using the button below." : `Reply to this email and we’ll help you update your details.`,
      ],
      cta: o.manageLink ? { label: "Update my card", href: o.manageLink } : undefined,
    }, `failed-${o.key}`);
  },

  monthlyStopped(o: { to: string; name?: string | null; amount: string; code: string }) {
    return render(o.to, "Your monthly gift has been stopped", {
      heading: "Your monthly gift has stopped.",
      paragraphs: [
        hello(o.name),
        `As requested, your monthly gift of ${o.amount} has been cancelled and no further payments will be taken.`,
        "Thank you for everything you’ve given. You’re always welcome back — and if this wasn’t intended, just reply and we’ll help.",
      ],
      cta: { label: "Give again", href: `${site.url}/donate#give` },
    }, `stopped-${o.code}`);
  },

  teamNotice(o: { to: string; amount: string; donor: string; kind: string; destination: string; reference: string }) {
    return render(o.to, `New gift: ${o.amount} (${o.kind})`, {
      heading: `New ${o.kind} gift received.`,
      paragraphs: [`${o.donor} gave ${o.amount}, directed to ${o.destination}.`],
      facts: [["Amount", o.amount], ["Type", o.kind], ["Donor", o.donor], ["Reference", o.reference]],
      footnote: "Full details are in the Paystack dashboard.",
    }, `team-${o.reference}`);
  },
};

/* ---------------------------------------------------------------- */
/* Donor account emails                                              */
/* ---------------------------------------------------------------- */

export const accountEmails = {
  signIn(o: { to: string; link: string; code: string; isNew: boolean }) {
    return render(o.to, o.isNew ? "Confirm your email to create your donor account" : "Your sign-in link", {
      heading: o.isNew ? "Confirm your email." : "Sign in to your donor account.",
      paragraphs: [
        o.isNew
          ? "Welcome! Confirm this is your email address to finish creating your Attayseer donor account."
          : "Use the button below to sign in. It works once and expires in one hour.",
        "Or enter this code on the sign-in page:",
      ],
      code: o.code,
      cta: { label: o.isNew ? "Confirm and continue" : "Sign in", href: o.link },
      footnote: "If you didn’t ask for this, you can ignore this email — no account changes will be made.",
    });
  },

  newProject(o: {
    to: string;
    name?: string | null;
    title: string;
    summary: string;
    when?: string | null;
    projectUrl: string;
    giveUrl: string;
    unsubscribe: string;
    key: string;
  }) {
    return render(o.to, `New project: ${o.title}`, {
      heading: o.title,
      paragraphs: [
        hello(o.name),
        "We’ve just launched a new project and wanted you to be among the first to know.",
        o.summary,
      ],
      facts: o.when ? [["When", o.when]] : undefined,
      cta: { label: "Contribute to this project", href: o.giveUrl },
      footnote: `Read more about it: ${o.projectUrl}`,
      unsubscribe: o.unsubscribe,
    }, `project-${o.key}`);
  },

  nudge(o: {
    to: string;
    name?: string | null;
    projects: { title: string; url: string }[];
    giveUrl: string;
    unsubscribe: string;
    key: string;
  }) {
    return render(o.to, "Here’s what your support is building", {
      heading: "A quick update from the field.",
      paragraphs: [
        hello(o.name),
        "Thank you for giving with us before. Here’s what we’re working on now — if you’re able to give again, every contribution goes straight to the work.",
        ...o.projects.map((p) => `• ${p.title} — ${p.url}`),
      ],
      cta: { label: "Give again", href: o.giveUrl },
      unsubscribe: o.unsubscribe,
    }, `nudge-${o.key}`);
  },
};

/** Volunteer and event emails. */
export const opsEmails = {
  volunteerReceived: ({ to, name }: { to: string; name: string }) =>
    render(to, "We’ve received your volunteer application", {
      heading: "Thank you for offering your time.",
      paragraphs: [
        hello(name),
        "We’ve received your application to volunteer with the foundation. Our team reviews every application personally and will contact you about suitable opportunities.",
        "If anything changes in the meantime, just reply to this email.",
      ],
    }),
  volunteerApproved: ({ to, name, program }: { to: string; name: string; program?: string | null }) =>
    render(to, "Welcome to the volunteer team", {
      heading: "Welcome aboard.",
      paragraphs: [
        hello(name),
        program
          ? `Your volunteer application has been approved, and you’ll be working with our ${program} programme. We’ll be in touch shortly with next steps.`
          : "Your volunteer application has been approved. We’ll be in touch shortly with next steps and the first activities you can join.",
      ],
    }),
  eventRegistered: ({ to, name, event, when, where, guests, url }: { to: string; name: string; event: string; when: string; where: string; guests: number; url: string }) =>
    render(to, `You’re registered: ${event}`, {
      heading: "You’re on the list.",
      paragraphs: [hello(name), `Thank you for registering for ${event}. We look forward to seeing you.`],
      facts: [
        ["Event", event],
        ["When", when],
        ["Where", where],
        ["People", String(guests)],
      ],
      cta: { label: "Event details", href: url },
      footnote: "Can’t make it any more? Reply to this email so we can offer your place to someone else.",
    }),
};
