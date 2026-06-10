import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { UserManager, User, WebStorageStateStore } from "oidc-client";

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isCallbackHandled = useRef(false);
  const tryCount = useRef(0);

  // ←←← YOUR CONFIGURATION ←←←
  const oidcConfig = useMemo(() => {
    return {
      authority: "https://iip-server.dpkharazmi.com", // Your IdP URL
      client_id: "0ffc74b9aca544c3a3c5b71094ce5ed7", // Your client_id
      redirect_uri: `${window.location.origin}/callback`,
      silent_redirect_uri: `${window.location.origin}/silent-refresh.html`,
      post_logout_redirect_uri: window.location.origin,
      response_type: "id_token token", // Implicit Flow
      scope: "openid profile ACS",
      automaticSilentRenew: true,
      loadUserInfo: true,
      silentRequestTimeout: 10000, // 10 seconds
      monitorSession: true,
      userStore: new WebStorageStateStore({ store: window.localStorage }),
      // response_mode: "fragment",
      // Optional: response_mode: 'fragment' (default for implicit)
    };
  }, []);

  const userManager = useMemo(() => new UserManager(oidcConfig), [oidcConfig]);
  console.log(userManager);

  // Handle messages from silent-renew.html
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === "oidc-silent-callback") {
        console.log("Received silent callback via postMessage");
        // The library will pick up the data from URL/hash automatically
        console.log(event.data);
        window.history.replaceState({}, document.title, "/");
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // Silent renew success handler
  const handleSilentRenew = useCallback(async () => {
    try {
      if (tryCount.current === 0) {
        tryCount.current = 1;
        const renewedUser = await userManager.signinSilent();
        setUser(renewedUser);
        tryCount.current = 0;
        console.log("🔄 Token silently renewed");
      }
    } catch (err) {
      console.error("Silent renew failed:", err);
      setUser(null); // Force re-login if silent renew fails
    }
  }, [userManager]);

  const handleTokenExpired = useCallback(() => {
    if (tryCount.current === 0) {
      console.warn("Token expired");
      setUser(null);
    }
  }, []);

  useEffect(() => {
    console.log(window.location.hash);
    console.log(window.location);
    const initAuth = async () => {
      // Prevent double processing in Strict Mode
      if (isCallbackHandled.current) return;

      const isCallback =
        window.location.pathname.includes("/callback") ||
        window.location.hash.includes("id_token");

      if (isCallback) {
        isCallbackHandled.current = true;
        try {
          console.log("Processing OIDC callback...");
          const userData = await userManager.signinRedirectCallback();
          // const userData = await userManager.signinSilent();
          console.log("Callback successful:", userData);
          setUser(userData);

          // Clean the URL (remove hash and callback path)
          window.history.replaceState({}, document.title, "/");
        } catch (err: any) {
          console.error("Callback error:", err);
          setError(err.message || "Authentication callback failed");
        }
      } // Handle silent renew callback
      else if (window.location.pathname.includes("/silent-refresh")) {
        console.log("silent-refresh");
        isCallbackHandled.current = true;
        try {
          await userManager.signinSilentCallback();
          // window.history.replaceState({}, document.title, "/");
        } catch (err) {
          console.error("Silent callback error:", err);
        }
        return;
      } else {
        // Normal page load - check for existing user
        try {
          const currentUser = await userManager.getUser();
          if (currentUser && !currentUser.expired) {
            setUser(currentUser);
          }
        } catch (err) {
          console.error("Get user error:", err);
        }
      }

      setLoading(false);
    };

    initAuth();

    // Listen for token expiration events
    userManager.events.addAccessTokenExpiring(handleSilentRenew);
    userManager.events.addAccessTokenExpired(handleTokenExpired);

    return () => {
      userManager.events.removeAccessTokenExpiring(handleSilentRenew);
      userManager.events.removeAccessTokenExpired(handleTokenExpired);
    };
  }, [userManager, handleSilentRenew, handleTokenExpired]);

  const login = () => {
    userManager.signinRedirect().catch(console.error);
  };

  const logout = () => {
    userManager.signoutRedirect().catch(console.error);
  };

  if (loading) {
    return (
      <div style={{ padding: "50px", textAlign: "center" }}>
        Authenticating...
      </div>
    );
  }

  return (
    <div
      style={{
        padding: "40px",
        maxWidth: "800px",
        margin: "0 auto",
        fontFamily: "system-ui",
      }}
    >
      <h1 style={{ textAlign: "center" }}>
        🔐 React OIDC Implicit Flow + Silent Refresh
      </h1>

      {error && <p style={{ color: "red" }}>{error}</p>}

      {!user ? (
        <div style={{ textAlign: "center", marginTop: "80px" }}>
          <button
            onClick={login}
            style={{
              padding: "16px 36px",
              fontSize: "18px",
              background: "#007bff",
              color: "white",
              cursor: "pointer",
              border: "none",
              borderRadius: "8px",
            }}
          >
            Sign In
          </button>
        </div>
      ) : (
        <div style={{ textAlign: "center" }}>
          <h2>
            Welcome, {user.profile.name || user.profile.preferred_username}!
          </h2>
          <p>
            <strong>Email:</strong> {user.profile.email}
          </p>
          <p>
            <strong>Expires in:</strong>{" "}
            {Math.round(user.expires_at! - Date.now() / 1000)} seconds
          </p>

          <button
            onClick={logout}
            style={{
              padding: "12px 28px",
              background: "#dc3545",
              color: "white",
              border: "none",
              cursor: "pointer",
              borderRadius: "6px",
              marginTop: "20px",
            }}
          >
            Logout
          </button>
        </div>
      )}

      <div
        style={{
          marginTop: "40px",
          fontSize: "14px",
          color: "#666",
          textAlign: "center",
        }}
      >
        <strong>Silent Refresh Active</strong> — Token will auto-renew before
        expiry.
      </div>
    </div>
  );
}

export default App;
