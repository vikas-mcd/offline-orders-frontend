import React from "react";
import PageBreadcrumb from "../components/common/PageBreadCrumb";
import PageMeta from "../components/common/PageMeta";
import UserMetaCard from "../components/UserProfile/UserMetaCard";
import UserInfoCard from "../components/UserProfile/UserInfoCard";
import UserAddressCard from "../components/UserProfile/UserAddressCard";
import Alert from "../components/ui/alert/Alert";
import Button from "../components/ui/button/Button";
import { Modal } from "../components/ui/modal";
import Input from "../components/form/input/InputField";
import Label from "../components/form/Label";
import UserForm from "./Users/components/UserForm";
import useUsers, { User, UserPayload } from "./Users/useUsers";
import { getStoredToken, getStoredUser, setAuthSession } from "../lib/authSession";

export default function UserProfiles() {
  const [profileUser, setProfileUser] = React.useState<User | null>(null);
  const [pageError, setPageError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [passwordError, setPasswordError] = React.useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = React.useState<string | null>(null);
  const [passwordLoading, setPasswordLoading] = React.useState(false);

  const {
    loading,
    fetchUserById,
    updateUser,
    changePassword,
  } = useUsers();

  React.useEffect(() => {
    const currentUser = getStoredUser();
    const userId = currentUser?.id;

    if (!userId) {
      setPageError("Unable to resolve current user.");
      return;
    }

    void (async () => {
      try {
        const fetchedUser = await fetchUserById(userId);
        setProfileUser(fetchedUser);
        setPageError(null);

        setAuthSession({
          token: getStoredToken() || undefined,
          accessToken: getStoredToken() || undefined,
          user: fetchedUser as unknown as Record<string, unknown>,
        });
      } catch {
        setPageError("Failed to load profile information.");
      }
    })();
  }, [fetchUserById]);

  const handleUpdateProfile = async (payload: UserPayload | Partial<UserPayload>) => {
    if (!profileUser) {
      return;
    }

    const updated = await updateUser(profileUser.id, payload);
    const latest = updated || (await fetchUserById(profileUser.id));

    setProfileUser(latest);
    setSuccessMessage("Profile updated successfully.");
    setPageError(null);

    setAuthSession({
      token: getStoredToken() || undefined,
      accessToken: getStoredToken() || undefined,
      user: latest as unknown as Record<string, unknown>,
    });

    window.setTimeout(() => {
      setSuccessMessage(null);
    }, 2500);
  };

  const handleChangeOwnPassword = async () => {
    if (!profileUser) return;

    if (!currentPassword.trim() || !newPassword.trim() || !confirmPassword.trim()) {
      setPasswordError("Current password, new password and confirm password are required.");
      return;
    }

    const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!passwordRegex.test(newPassword.trim())) {
      setPasswordError("New password must be at least 8 characters and include one uppercase letter, one number, and one special character.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirm password must match.");
      return;
    }

    setPasswordError(null);
    setPasswordSuccess(null);
    setPasswordLoading(true);

    try {
      await changePassword(profileUser.id, newPassword.trim(), currentPassword.trim());
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess("Password changed successfully.");
      window.setTimeout(() => {
        setPasswordSuccess(null);
      }, 2500);
    } catch {
      setPasswordError("Failed to change password. Please verify your current password and try again.");
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <>
      <PageMeta
        title="User Profile"
        description=""
      />
      <PageBreadcrumb pageTitle="Profile" />

      <div className="space-y-6">
        {pageError ? (
          <Alert
            variant="error"
            title="Profile Error"
            message={pageError}
            showLink={false}
          />
        ) : null}

        {successMessage ? (
          <Alert
            variant="success"
            title="Success"
            message={successMessage}
            showLink={false}
          />
        ) : null}

        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
          <div className="mb-5 flex items-center justify-between lg:mb-7">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Profile</h3>
            {profileUser ? (
              <Button size="sm" onClick={() => setIsEditOpen(true)}>Edit Profile</Button>
            ) : null}
          </div>

          {profileUser ? (
            <div className="space-y-6">
              <UserMetaCard user={profileUser} />
              <UserInfoCard user={profileUser} />
              <UserAddressCard user={profileUser} />
            </div>
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">Loading profile...</p>
          )}
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
          <div className="mb-5 lg:mb-6">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Account Settings</h3>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="md:col-span-2">
              <Label htmlFor="currentPassword">Current Password</Label>
              <Input
                id="currentPassword"
                name="currentPassword"
                type="password"
                value={currentPassword}
                onChange={(event) => {
                  setCurrentPassword(event.target.value);
                  setPasswordError(null);
                }}
                placeholder="Current password"
              />
            </div>

            <div>
              <Label htmlFor="newPassword">New Password</Label>
              <Input
                id="newPassword"
                name="newPassword"
                type="password"
                value={newPassword}
                onChange={(event) => {
                  setNewPassword(event.target.value);
                  setPasswordError(null);
                }}
                placeholder="New password"
              />
            </div>

            <div>
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setPasswordError(null);
                }}
                placeholder="Confirm new password"
              />
            </div>
          </div>

          {passwordError ? <p className="mt-4 text-sm text-error-500">{passwordError}</p> : null}
          {passwordSuccess ? <p className="mt-4 text-sm text-success-600 dark:text-success-400">{passwordSuccess}</p> : null}

          <div className="mt-5">
            <Button onClick={() => { void handleChangeOwnPassword(); }} disabled={passwordLoading || !profileUser}>
              {passwordLoading ? "Updating..." : "Change Password"}
            </Button>
          </div>
        </div>
      </div>

      <Modal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        className="max-w-[900px] m-4"
      >
        <div className="max-h-[85vh] overflow-y-auto rounded-3xl bg-white p-4 dark:bg-gray-900 lg:p-8">
          <h4 className="mb-4 text-xl font-semibold text-gray-800 dark:text-white/90">Edit Profile</h4>
          {profileUser ? (
            <UserForm
              mode="edit"
              initialValues={profileUser}
              loading={loading}
              canEditIsActive={false}
              onSubmit={async (payload) => {
                await handleUpdateProfile(payload);
                setIsEditOpen(false);
              }}
            />
          ) : null}
        </div>
      </Modal>
    </>
  );
}
