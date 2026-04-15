import React from "react";
import PageBreadcrumb from "../components/common/PageBreadCrumb";
import PageMeta from "../components/common/PageMeta";
import Label from "../components/form/Label";
import Input from "../components/form/input/InputField";
import Button from "../components/ui/button/Button";
import Alert from "../components/ui/alert/Alert";
import useUsers from "./Users/useUsers";
import { getStoredUser } from "../lib/authSession";

export default function AccountSettings() {
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [pageError, setPageError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  const { changePassword, loading } = useUsers();

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const currentUser = getStoredUser();
    const userId = currentUser?.id;

    if (!userId) {
      setPageError("Unable to resolve current user.");
      return;
    }

    if (!currentPassword.trim() || !newPassword.trim() || !confirmPassword.trim()) {
      setPageError("Old password, new password and confirm password are required.");
      return;
    }

    const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!passwordRegex.test(newPassword.trim())) {
      setPageError("New password must be at least 8 characters and include one uppercase letter, one number, and one special character.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPageError("New password and confirm password must match.");
      return;
    }

    setPageError(null);

    try {
      await changePassword(userId, newPassword.trim(), currentPassword.trim());
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMessage("Password changed successfully.");

      window.setTimeout(() => {
        setSuccessMessage(null);
      }, 2500);
    } catch {
      setPageError("Failed to change password. Please verify your old password and try again.");
    }
  };

  return (
    <>
      <PageMeta title="Account Settings" description="" />
      <PageBreadcrumb pageTitle="Account Settings" />

      <div className="space-y-6">
        {pageError ? <Alert variant="error" title="Change Password Error" message={pageError} showLink={false} /> : null}
        {successMessage ? <Alert variant="success" title="Success" message={successMessage} showLink={false} /> : null}

        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
          <div className="mb-5 lg:mb-6">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Change Password</h3>
          </div>

          <form className="grid grid-cols-1 gap-5 md:grid-cols-2" onSubmit={handleSubmit}>
            <div className="md:col-span-2">
              <Label htmlFor="currentPassword">Old Password</Label>
              <Input
                id="currentPassword"
                name="currentPassword"
                type="password"
                value={currentPassword}
                onChange={(event) => {
                  setCurrentPassword(event.target.value);
                  setPageError(null);
                }}
                placeholder="Old password"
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
                  setPageError(null);
                }}
                placeholder="New password"
              />
            </div>

            <div>
              <Label htmlFor="confirmPassword">Confirm Password</Label>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setPageError(null);
                }}
                placeholder="Confirm password"
              />
            </div>

            <div className="md:col-span-2">
              <Button disabled={loading}>{loading ? "Updating..." : "Change Password"}</Button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
