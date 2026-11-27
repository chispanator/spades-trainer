import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Scorepad",
  description:
    "Keep score for a game of spades played with real cards, with bids, nils and bags tracked per player.",
};

export default function ScorepadLayout({ children }: LayoutProps<"/scorepad">) {
  return children;
}
