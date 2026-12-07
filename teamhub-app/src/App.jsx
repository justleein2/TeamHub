import { BrowserRouter, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./components/layout/AppShell";
import { AuthProvider } from "./context/AuthContext";

import CreateAccount from "./scenes/create_acc";
import HomePage from "./scenes/home_page";
import Login from "./scenes/login";
import Messages from "./scenes/messages";
import NotFound from "./scenes/not_found";
import Profile from "./scenes/profile";
import Teams from "./scenes/team_pages/teams";
import CreateTeam from "./scenes/team_pages/teams/create_team";
import Team from "./scenes/team_pages/teams/team";
import Schedule from "./scenes/schedule";
import EventPage from "./scenes/team_pages/teams/event";
import EditProfilePage from "./scenes/edit_profile";
import EditTeamPage from "./scenes/team_pages/teams/edit_team";


export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/Login" element={<Login />} />
          <Route path="/Create-Account" element={<CreateAccount />} />

          {/* Signed-in pages that share the sidebar layout */}
          <Route element={<RequireAuth />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/Teams" element={<Teams />} />
            <Route path="/Teams/Create-Team" element={<CreateTeam />} />
            <Route path="/teams/:teamId" element={<Team />} />
            <Route path="/teams/:teamId/edit" element={<EditTeamPage />} />
            <Route path="/teams/:teamId/events/:eventId" element={<EventPage />} />
            <Route path="/Messages" element={<Messages />} />
            <Route path="/Messages/:conversationId" element={<Messages />} />
            <Route path="/Schedule" element={<Schedule />} />
            <Route path="/Profile" element={<Profile />} />
            <Route path="/Profile/Edit" element={<EditProfilePage />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}