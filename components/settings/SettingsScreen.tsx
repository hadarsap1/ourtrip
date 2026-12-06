"use client";

import { InstallPrompt } from "@/components/InstallPrompt";
import { StepsSettings } from "@/components/settings/StepsSettings";
import { BackupCard } from "@/components/settings/BackupCard";
import { TripBudgetCard } from "@/components/settings/TripBudgetCard";
import { BudgetCategoriesCard } from "@/components/settings/BudgetCategoriesCard";
import { AiBudgetCard } from "@/components/settings/AiBudgetCard";
import { MyKidsCard } from "@/components/settings/MyKidsCard";
import { GuestEmailCard, GuestPushCard } from "@/components/settings/GuestPushCard";
import { PreviewCard } from "@/components/settings/PreviewCard";
import { ErrorLogCard } from "@/components/settings/ErrorLogCard";
import { strings } from "@/lib/strings";

/**
 * Settings, reached from the gear on More. Each card decides for itself who
 * sees it (steps, AI budget and backup: parents only; my kids, push and the daily email: guests only; view as and the device's error log: parents only);
 * access is still RLS.
 */
export function SettingsScreen() {
  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col gap-4 px-4 pt-6 pb-4 sm:max-w-2xl">
      {/* back is the global one above every screen (TopBar) */}
      <header className="flex items-center gap-2">
        <h1 className="ot-title">{strings.settings.title}</h1>
      </header>
      {/* Renders only while the app is not installed yet (Safari tab), and
          disappears for good once it is on the home screen. */}
      <InstallPrompt />
      <MyKidsCard />
      <GuestPushCard />
      <GuestEmailCard />
      <PreviewCard />
      <StepsSettings />
      <TripBudgetCard />
      <BudgetCategoriesCard />
      <AiBudgetCard />
      <BackupCard />
      <ErrorLogCard />
    </div>
  );
}
