import { Suspense } from "react";
import { requireDonor } from "@/lib/auth";
import { Card, PanelHeading, PanelSkeleton } from "../parts";
import { DeleteAccountForm, PreferencesForm, ProfileForm } from "../forms";
import { getDictionary } from "@/i18n/server";

export async function generateMetadata() {
  return { title: (await getDictionary()).account.nav.profile };
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<PanelSkeleton rows={4} />}>
      <Profile />
    </Suspense>
  );
}

async function Profile() {
  const donor = await requireDonor("/account/profile");
  const dict = await getDictionary();
  const t = dict.account.profile;
  return (
    <>
      <PanelHeading eyebrow={t.eyebrow} title={dict.account.nav.profile} />
      <div className="grid gap-8">
        <Card>
          <h2 className="mb-6 font-display text-2xl">{t.details}</h2>
          <ProfileForm name={donor.fullName} phone={donor.phone} country={donor.country} email={donor.email} />
        </Card>

        <Card>
          <h2 id="emails" className="mb-2 scroll-mt-28 font-display text-2xl">
            {t.emailsTitle}
          </h2>
          <p className="mb-4 text-ink-700">{t.emailsBody}</p>
          <PreferencesForm projects={donor.notifyProjects} reminders={donor.notifyReminders} />
        </Card>

        <Card className="border-red-600/20">
          <h2 className="font-display text-2xl">{t.deleteTitle}</h2>
          <p className="mt-2 mb-6 max-w-2xl text-ink-700">
            {t.deleteBody}
          </p>
          <DeleteAccountForm email={donor.email} />
        </Card>
      </div>
    </>
  );
}
