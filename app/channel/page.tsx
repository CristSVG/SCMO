import type { Metadata } from "next";
import { ChannelForm } from "@/components/channel-form";
import { getChannel } from "@/lib/db";

export const metadata: Metadata = { title: "My channel" };
// Reads the local database, so it has to be rendered on every visit.
export const dynamic = "force-dynamic";

export default function ChannelPage() {
  return (
    <div className="sections">
      <div className="page-intro">
        <h1>My channel</h1>
        <p className="soft">This goes with every idea, so suggestions fit you and not just anyone.</p>
      </div>
      <ChannelForm initial={getChannel()} />
    </div>
  );
}
