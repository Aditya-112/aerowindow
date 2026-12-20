import { useEffect, useState, type ReactNode } from "react";
import { OidcClient, UserManager, WebStorageStateStore } from "oidc-client-ts";
import { Button } from "./components/ui/button";
const authority = import.meta.env.VITE_AUTH_AUTHORITY,
  clientId = import.meta.env.VITE_AUTH_CLIENT_ID;
const publicDemoUrl = import.meta.env.VITE_PUBLIC_DEMO_URL;
const cognitoLoginOrigin = import.meta.env.VITE_COGNITO_LOGIN_ORIGIN;
const manager =
  authority && clientId
    ? new UserManager({
        authority,
        client_id: clientId,
        redirect_uri: window.location.origin + "/",
        post_logout_redirect_uri: window.location.origin + "/",
        response_type: "code",
        disablePKCE: false,
        scope: "openid email",
        automaticSilentRenew: true,
        userStore: new WebStorageStateStore({ store: window.sessionStorage }),
      })
    : null;

async function redirectToRegistration(userManager: UserManager) {
  const client = new OidcClient(userManager.settings);
  const request = await client.createSigninRequest({ request_type: "si:r" });
  const url = new URL(request.url);
  if (
    url.protocol !== "https:" ||
    url.origin !== cognitoLoginOrigin ||
    url.pathname !== "/oauth2/authorize"
  ) {
    throw new Error("Unexpected Cognito authorization endpoint");
  }
  // Use Cognito's hosted registration with the SDK-generated state and PKCE.
  url.pathname = "/signup";
  window.location.assign(url.href);
}

let initialization: Promise<boolean> | undefined;
async function initialize() {
  if (!manager) return true;
  initialization ??= (async () => {
    const query = new URLSearchParams(window.location.search);
    if (query.has("state") && (query.has("code") || query.has("error"))) {
      await manager.signinRedirectCallback();
      window.history.replaceState({}, "", window.location.pathname);
    }
    const user = await manager.getUser();
    return !!user && !user.expired;
  })();
  return initialization;
}
export async function authorizationHeaders(): Promise<Record<string, string>> {
  if (!manager) return {};
  const user = await manager.getUser();
  if (!user || user.expired)
    throw new Error("Your session has expired. Sign in again.");
  return { Authorization: `Bearer ${user.access_token}` };
}
export function AuthBoundary({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(!manager),
    [loading, setLoading] = useState(!!manager),
    [error, setError] = useState("");
  useEffect(() => {
    let mounted = true;
    initialize()
      .then((ok) => {
        if (mounted) {
          setSignedIn(ok);
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted) {
          setError("Sign-in could not be completed. Please try again.");
          setLoading(false);
        }
      });
    const expired = () => setSignedIn(false);
    manager?.events.addAccessTokenExpired(expired);
    return () => {
      mounted = false;
      manager?.events.removeAccessTokenExpired(expired);
    };
  }, []);
  if (!manager) return <>{children}</>;
  if (loading)
    return <div className="error-state">Restoring your session…</div>;
  if (!signedIn)
    return (
      <div className="signin-page">
        <div className="brand-symbol">A</div>
        <h1>AeroWindow</h1>
        <p>Sign in or create an account with a verified email.</p>
        {error && <p role="alert">{error}</p>}
        <div className="signin-actions">
          <Button
            onClick={() =>
              manager
                .signinRedirect()
                .catch(() => setError("Unable to open the sign-in service."))
            }
          >
            Sign In
          </Button>
          {cognitoLoginOrigin && (
            <Button
              variant="outline"
              onClick={() =>
                redirectToRegistration(manager).catch(() =>
                  setError("Unable to open account registration."),
                )
              }
            >
              Create Account
            </Button>
          )}
        </div>
        {publicDemoUrl && (
          <p>
            <Button asChild variant="outline">
              <a href={publicDemoUrl}>Try the public demo</a>
            </Button>
          </p>
        )}
      </div>
    );
  return (
    <>
      <button
        className="signout-button"
        onClick={() =>
          (async () => {
            if (!cognitoLoginOrigin) return manager.signoutRedirect();
            const url = new URL("/logout", cognitoLoginOrigin);
            if (url.protocol !== "https:")
              throw new Error("Invalid login domain");
            url.searchParams.set("client_id", clientId);
            url.searchParams.set("logout_uri", window.location.origin + "/");
            await manager.removeUser();
            setSignedIn(false);
            window.location.assign(url.href);
          })().catch(() => setError("Unable to sign out."))
        }
      >
        Sign out
      </button>
      {error && <p role="alert">{error}</p>}
      {children}
    </>
  );
}
