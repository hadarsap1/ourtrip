import { LearningScreen } from "@/components/learning/LearningScreen";
import type { Metadata } from "next";
import { strings } from "@/lib/strings";

export const metadata: Metadata = { title: strings.pageTitles.learning };

export default function LearningPage() {
  return <LearningScreen />;
}
