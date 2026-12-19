import type { Metadata } from "next"
import { ReviewSession } from "@/components/review/review-session"
import { allReviewQuestions } from "@/components/review/questions"

export const metadata: Metadata = { title: "Review", robots: { index: false, follow: false } }

export default function ReviewPage() {
  return <ReviewSession questions={allReviewQuestions()} />
}
