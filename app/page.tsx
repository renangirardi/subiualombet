import { messages } from "@/lib/messages/messages";

export default function HomePage() {
  return (
    <main>
      <h1>{messages.appName}</h1>
      <p>{messages.underConstruction}</p>
    </main>
  );
}
