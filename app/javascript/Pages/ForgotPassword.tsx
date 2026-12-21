import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../Auth";
import { Button, Input, Label } from "../Components/ui";

const ForgotPassword = () => {
  const location = useLocation();
  const auth = useAuth();
  const [email, setEmail] = useState<string>(location.state?.email ?? "");
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim()) return;
    setSending(true);
    try {
      await auth.requestPasswordReset(email.trim());
      setSentTo(email.trim());
    } catch {
      // The client already showed what went wrong.
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-[60vh] px-4 py-8">
      <div className="w-full max-w-md">
        <div className="bg-card rounded-2xl p-6 sm:p-8 space-y-5 sm:space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-display font-semibold text-foreground">
              Reset your password
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground">
              {sentTo
                ? "Check your email"
                : "We'll email you a link to choose a new one"}
            </p>
          </div>
          {sentTo ? (
            <div className="space-y-4 sm:space-y-5">
              <p className="text-sm sm:text-base text-foreground">
                If <span className="font-medium">{sentTo}</span> has an account,
                a reset link is on its way. It works for 6 hours. Check your
                spam folder if it doesn't show up in a few minutes.
              </p>
              <Button
                variant="outline"
                className="w-full min-h-[44px]"
                onClick={() => setSentTo(null)}
              >
                Use a different email
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4 sm:space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm sm:text-base">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 sm:h-11 min-h-[44px]"
                />
              </div>
              <Button
                type="submit"
                disabled={sending || !email.trim()}
                className="w-full h-11 sm:h-12 bg-primary text-primary-foreground hover:bg-primary/90 min-h-[44px]"
                size="lg"
              >
                {sending ? "Sending…" : "Email me a reset link"}
              </Button>
            </form>
          )}
          <div className="text-center text-xs sm:text-sm">
            <Link
              to="/login"
              state={location.state}
              className="text-primary hover:text-primary/80 hover:underline font-medium"
            >
              Back to log in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
