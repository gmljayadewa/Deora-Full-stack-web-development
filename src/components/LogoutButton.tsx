"use client";

import { useState } from "react";

export default function LogoutButton() {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    if (loading) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
      });

      if (!res.ok) {
        throw new Error("Logout failed");
      }

      // Full reload intentionally clears client auth state.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login");
    } catch {
      setError("Logout failed. Try again.");
      setLoading(false);
    }
  };

  return (
    <>
      <button className="underline" onClick={handleLogout} disabled={loading}>
        {loading ? "Logging out..." : "Log out"}
      </button>

      <p role="status">{error}</p>
    </>
  );
}
