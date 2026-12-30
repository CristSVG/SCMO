import Link from "next/link";

export default function NotFound() {
  return (
    <div className="stack">
      <h1>That page isn&apos;t here</h1>
      <p>
        It may have been deleted. Go to <Link href="/videos">your videos</Link> or{" "}
        <Link href="/">start a new idea</Link>.
      </p>
    </div>
  );
}
