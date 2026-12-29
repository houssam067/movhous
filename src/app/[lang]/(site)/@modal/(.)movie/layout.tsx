import { TitleModal } from "@/frontend/components/title/title-modal";

/** Holds the window open while one title replaces another inside it. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <TitleModal>{children}</TitleModal>;
}
