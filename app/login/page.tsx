import { NavLink } from "@/components/nav-link";
import { LoginFields } from "@/components/login-fields";
import { getSession, homePath } from "@/lib/auth";
import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions";
import { Notice } from "@/components/notice";
import { PendingButton } from "@/components/pending-button";
import { PasskeyLogin } from "@/components/passkey-login";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await getSession();
  if (session) redirect(homePath(session.role));
  const params = await searchParams;
  return (
    <main className="signin">
      <section className="signin-pane">
        <div className="signin-brand"><span aria-hidden="true" />Announcement Handler</div>
        <div className="signin-body">
          <h1>Sign in</h1>
          <p>Manage your server’s announcements and events.</p>
          <Notice error={params.error} />
          <form action={loginAction}>
            <LoginFields />
            <PendingButton type="submit" className="primary" pendingText="Signing in…">
              Sign in
              <svg width="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
            </PendingButton>
          </form>
          <PasskeyLogin />
          <div className="feed-entry">Just here to read? <NavLink href="/live">Open live feed <svg width="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round"><path d="M5 19 19 5M6 5h13v13"/></svg></NavLink></div>
        </div>
      </section>
      <div className="signin-art" aria-hidden="true" />
    </main>
  );
}
