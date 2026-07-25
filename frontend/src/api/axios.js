import axios from "axios";
import activeTestSession from "../utils/activeTestSession";
import { exitFullscreen } from "../utils/fullscreenHelpers";

const api = axios.create({
  baseURL: "/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Prevents the save-then-logout flow below from re-triggering itself: if the
// save attempt's own API call also fails with 401 (token already expired),
// we don't want to loop back into this same handler again.
let isHandlingAuthFailure = false;

// Auto logout on 401 (expired/invalid token - i.e. session timeout) or when
// the account has been deactivated. Before tearing the session down, give
// any in-progress test a chance to save its currently-attended answers.
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const status = err.response?.status;
    const msg = err.response?.data?.message || "";
    const deactivated = status === 403 && msg.toLowerCase().includes("deactivated");

    if ((status === 401 || deactivated) && !isHandlingAuthFailure) {
      isHandlingAuthFailure = true;

      if (activeTestSession.current) {
        try {
          await activeTestSession.current();
        } catch {
          // Best-effort only - still log out below even if saving failed.
        }
      }

      localStorage.removeItem("token");
      localStorage.removeItem("user");
      exitFullscreen();
      if (!window.location.pathname.includes("/signin")) {
        window.location.href = deactivated ? "/signin?deactivated=1" : "/signin";
      }
    }
    return Promise.reject(err);
  }
);

export default api;
