import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Spinner } from "../../components/ui/misc";
import EditProfile from "../../components/edit/EditProfile";
import { updateProfile } from "../../firestore/Users";

// Edit Profile page: feeds the signed-in user's profile into the EditProfile form.
export default function EditProfilePage() {
  const { profile, user, patchProfile } = useAuth();
  if (!profile) return <Spinner />;

  const initial = {
    photoUrl: profile.photoUrl ?? "",
    username: profile.username ?? "",
    firstName: profile.firstName ?? "",
    lastName: profile.lastName ?? "",
    email: profile.email ?? user?.email ?? "",
  };

  return (
    <EditProfile
      key={profile.username} // re-initialize the form if the profile changes
      profile={initial}
      onSave={async (next) => {
        if (next.username !== profile.username) {
          throw new Error("Changing your username isn't available yet.");
        }
        const saved = await updateProfile(profile.username, { ...next, email: initial.email });
        patchProfile(saved);
      }}
      onDeleteAccount={async () => {
        throw new Error("Deleting your account isn't available yet.");
      }}
    />
  );
}