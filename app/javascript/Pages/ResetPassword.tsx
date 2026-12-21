import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../Auth";
import { Button, Input, Label, toast } from "../Components/ui";

/** Where the emailed link lands: /reset-password?token=… */
const ResetPassword = () => {
  const navigate = useNavigate();
  const auth = useAuth();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const mismatch =
    passwordConfirmation.length > 0 && password !== passwordConfirmation;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (mismatch) return;
    setSaving(true);
    setErrors([]);
    try {
      await auth.resetPassword(token, password, passwordConfirmation);
      toast({
        title: "Password changed",
        description: "You're logged in with your new password.",
      });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setErrors(Array.isArray(err) ? err.map(String) : []);
    } finally {
      setSaving(false);
    }
  };

  const tokenProblem = errors.some((e) => /token/i.test(e));

  if (!token || tokenProblem) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] px-4 py-8">
        <div className="w-full max-w-md">
          <div className="bg-card rounded-2xl p-6 sm:p-8 space-y-5 sm:space-y-6 text-center">
            <h2 className="text-2xl sm:text-3xl font-display font-semibold text-foreground">
              This link doesn't work
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground">
              Reset links work once and expire after 6 hours. Ask for a new one.
            </p>
            <Button asChild className="w-full min-h-[44px]">
              <Link to="/forgot-password">Send a new link</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-[60vh] px-4 py-8">
      <div className="w-full max-w-md">
        <div className="bg-card rounded-2xl p-6 sm:p-8 space-y-5 sm:space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-display font-semibold text-foreground">
              Choose a new password
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground">
              At least 6 characters
            </p>
          </div>
          <form onSubmit={submit} className="space-y-4 sm:space-y-5">
            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm sm:text-base">
                New password
              </Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10 sm:h-11 min-h-[44px]"
              />
            </div>
            <div className="space-y-2">
              <Label
                htmlFor="password-confirmation"
                className="text-sm sm:text-base"
              >
                Confirm new password
              </Label>
              <Input
                id="password-confirmation"
                type="password"
                autoComplete="new-password"
                value={passwordConfirmation}
                onChange={(e) => setPasswordConfirmation(e.target.value)}
                className="h-10 sm:h-11 min-h-[44px]"
              />
              {mismatch && (
                <p className="text-xs sm:text-sm text-destructive">
                  The passwords don't match.
                </p>
              )}
            </div>
            <Button
              type="submit"
              disabled={saving || !password || mismatch}
              className="w-full h-11 sm:h-12 bg-primary text-primary-foreground hover:bg-primary/90 min-h-[44px]"
              size="lg"
            >
              {saving ? "Saving…" : "Save new password"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
