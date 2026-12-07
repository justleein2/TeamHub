import { useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { cx } from "../../lib/format";
import Icon from "../ui/Icon";
import ThemeToggle from "../ui/ThemeToggle";
import { Avatar, SjuMark, Wordmark } from "../ui/misc";

// Tool bar Navigation
const NAV = [
  { to: "/", label: "Home", icon: "home", end: true },
  { to: "/Teams", label: "Teams", icon: "teams" },
  { to: "/Messages", label: "Messages", icon: "message" },
  { to: "/Schedule", label: "Schedule", icon: "calendar" },
  { to: "/Profile", label: "Profile", icon: "user" },
];

// Spinner shown while Firebase loads data.
function Spinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Loading">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-crimson-deep/20 border-t-crimson-deep" />
    </div>
  );
}

// Guards the signed-in pages
export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner />;
  
  // If user is not logged in Nav to Login page
  if (!user) {
    return <Navigate to="/Login" replace state={{ from: location.pathname }} />;
  }

  // Return if logged in
  return <AppShell />;
}

export default function AppShell() {
  const navigate = useNavigate();
  const { displayName, signOut, profile } = useAuth();
  const [signOutError, setSignOutError] = useState("");
  const { pathname } = useLocation();
  const wide = pathname.toLowerCase().startsWith("/schedule");

  // Sign user out 
  const handleSignOut = async () => {
    try {
      setSignOutError("");
      await signOut();
      navigate("/Login", { replace: true });
    } catch (err) {
      console.error("Sign out failed:", err);
      setSignOutError("Couldn't sign out. Please try again.");
    }
  };

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col bg-crimson-deep text-white lg:flex">
        <div className="px-6 pb-8 pt-7">
         <Link to="/" className="inline-block rounded-lg hover:opacity-90" aria-label="TeamHub home">
          <Wordmark tone="white" />
        </Link>
        </div>
        <nav aria-label="Main" className="flex flex-col gap-1 px-3">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cx(
                  "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors",
                  isActive ? "bg-white/12 text-white" : "text-white/70 hover:bg-white/6 hover:text-white",
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-gold" />}
                  <Icon name={item.icon} />
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto border-t border-white/10 p-4">
          <div className="mb-4">
            <ThemeToggle />
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/Profile"
              className="-m-1.5 flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1.5 transition-colors hover:bg-white/10"
              title="View your profile"
            >
              <Avatar name={displayName || "?"} url={profile?.photoUrl} size={38} />
              <p className="min-w-0 flex-1 truncate text-sm font-semibold">{displayName}</p>
            </Link>
            <button
              onClick={handleSignOut}
              className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white"
              aria-label="Sign out"
              title="Sign out"
            >
              <Icon name="logout" size={18} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-white/10 bg-crimson-deep px-4 text-white lg:hidden">
        <Link to="/" className="flex items-center gap-2.5 rounded-lg hover:opacity-90" aria-label="TeamHub home">
          <SjuMark tone="white" className="w-6" />
          <span className="font-serif text-lg font-semibold">TeamHub</span>
        </Link>
        <span className="flex items-center gap-1">
          <ThemeToggle compact />
          <button
            onClick={handleSignOut}
            className="rounded-lg p-2 text-white/70 hover:bg-white/10"
            aria-label="Sign out"
          >
            <Icon name="logout" size={18} />
          </button>
        </span>
      </header>

      <main className="min-w-0 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
        <div className={cx("mx-auto", wide ? "max-w-none" : "max-w-5xl")}>
          {signOutError && <p role="alert" className="mb-4 text-sm text-danger">{signOutError}</p>}
          <Outlet />
        </div>
      </main>

      {/* Mobile tab bar */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cx(
                "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
                isActive ? "text-crimson-ink" : "text-muted",
              )
            }
          >
            <Icon name={item.icon} size={22} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}