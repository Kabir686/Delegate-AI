"use client";

/**
 * Sign-in pieces. These are only rendered when Clerk is set up (both keys
 * in the environment), because Clerk's components need <ClerkProvider>.
 */
import { ClerkFailed, ClerkLoaded, ClerkLoading, Show, SignInButton, UserButton, useClerk, useUser } from "@clerk/nextjs";

export function NavAuth() {
  return (
    <>
      <ClerkLoaded>
        <Show when="signed-out">
          <SignInButton mode="modal"><button type="button" className="nav-btn">Sign in</button></SignInButton>
        </Show>
        <Show when="signed-in"><UserButton /></Show>
      </ClerkLoaded>
      <ClerkFailed><span className="hint" title="Sign-in could not load">Sign-in unavailable</span></ClerkFailed>
    </>
  );
}

function SignedInAccount() {
  const { user } = useUser();
  const clerk = useClerk();
  const name = user?.primaryEmailAddress?.emailAddress || user?.username || "your account";
  return (
    <>
      <p>Signed in as {name}.</p>
      <div className="btn-row tight">
        <button type="button" className="btn" onClick={() => clerk.openUserProfile()}>Manage account</button>
        <button type="button" className="btn secondary" onClick={() => clerk.signOut()}>Sign out</button>
      </div>
      <p className="hint">To delete your account, open “Manage account”, then Security.</p>
    </>
  );
}

export function AccountCard({ required }: { required: boolean }) {
  return (
    <>
      <ClerkLoading><p>Loading sign-in…</p></ClerkLoading>
      <ClerkFailed>
        <p>Sign-in could not load. Check your connection or ad blocker and reload the page.</p>
      </ClerkFailed>
      <ClerkLoaded>
        <Show when="signed-in"><SignedInAccount /></Show>
        <Show when="signed-out">
          <p>Not signed in.{required ? " You need an account to use the practice tools." : " An account is optional: every tool works without one."}</p>
          <div className="btn-row tight">
            <SignInButton mode="modal"><button type="button" className="btn">Sign in / Sign up</button></SignInButton>
          </div>
        </Show>
      </ClerkLoaded>
    </>
  );
}

export function SignInNotice() {
  return (
    <Show when="signed-out">
      <div className="notice narrow" style={{ marginBottom: "1.5rem" }}>
        Please{" "}
        <SignInButton mode="modal">
          <button type="button" className="nav-btn" style={{ color: "inherit", textDecoration: "underline", fontSize: "inherit" }}>sign in</button>
        </SignInButton>{" "}
        to use the practice tools. It is free.
      </div>
    </Show>
  );
}
