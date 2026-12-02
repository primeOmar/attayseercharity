import { Suspense } from "react";
import { requireDonor } from "@/lib/auth";
import { Card, PanelHeading, PanelSkeleton } from "../parts";
import { DeleteAccountForm, PreferencesForm, ProfileForm } from "../forms";

export const metadata = { title: "Profile & emails" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<PanelSkeleton rows={4} />}>
      <Profile />
    </Suspense>
  );
}

async function Profile() {
  const donor = await requireDonor("/account/profile");
  return (
    <>
      <PanelHeading eyebrow="Settings" title="Profile & emails" />
      <div className="grid gap-8">
        <Card>
          <h2 className="mb-6 font-display text-2xl">Your details</h2>
          <ProfileForm name={donor.fullName} phone={donor.phone} country={donor.country} email={donor.email} />
        </Card>

        <Card>
          <h2 id="emails" className="mb-2 scroll-mt-28 font-display text-2xl">
            Email preferences
          </h2>
          <p className="mb-4 text-ink-700">Choose what we send you. Every email also has a one-click unsubscribe link.</p>
          <PreferencesForm projects={donor.notifyProjects} reminders={donor.notifyReminders} />
        </Card>

        <Card className="border-red-600/20">
          <h2 className="font-display text-2xl">Delete account</h2>
          <p className="mt-2 mb-6 max-w-2xl text-ink-700">
            This removes your sign-in and profile. Payment records stay with Paystack as required for our accounts, and any monthly gift keeps
            running until you cancel it under Monthly giving.
          </p>
          <DeleteAccountForm email={donor.email} />
        </Card>
      </div>
    </>
  );
}
