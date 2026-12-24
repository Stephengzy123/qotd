import type { ReactNode } from "react";
import { ChannelWorkspace, WorkspacePage } from "./channel-workspace";

export function LiveThemeShell({ children }: { children: ReactNode }) {
  return <ChannelWorkspace>
    <WorkspacePage className="live-feedback live-history" title="What’s new">{children}</WorkspacePage>
  </ChannelWorkspace>;
}
