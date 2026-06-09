import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import { AuthProvider } from "react-oidc-context-implicit";
import { WebStorageStateStore } from "oidc-client-ts";

const oidcConfig = {
  authority: "https://iip-server.dpkharazmi.com", // Your IdentityServer URL
  client_id: "0ffc74b9aca544c3a3c5b71094ce5ed7",
  redirect_uri: `${window.location.origin}/callback`,
  silentRedirectUri: `${window.location.origin}/silent-renew`,
  postLogoutRedirectUri: window.location.origin,
  // responseType: "code",
  scope: "openid profile ACS", // Add your API scopes
  response_type: "token id_token",
  automaticSilentRenew: true,
  loadUserInfo: true,

  // Recommended for IdentityServer
  userStore: new WebStorageStateStore({ store: window.localStorage }),
};

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AuthProvider {...oidcConfig}>
      <App />
    </AuthProvider>
  </React.StrictMode>,
);
