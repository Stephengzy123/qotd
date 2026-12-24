import { ChannelWorkspace } from "@/components/channel-workspace";
import "./live.css";

export default function LiveLayout({ children }: { children: React.ReactNode }) {
  return <ChannelWorkspace>{children}</ChannelWorkspace>;
}
