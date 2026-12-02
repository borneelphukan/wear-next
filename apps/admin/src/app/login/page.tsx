"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Card,
  CardContent,
  Icon,
  Input,
  SegmentedControl,
} from "@wear-next/ui";
import { registerAdmin } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/format";

type Tab = "login" | "register";

export default function LoginPage() {
  const router = useRouter();
  const { login, ready, isAuthenticated } = useAuth();

  const [tab, setTab] = useState<Tab>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [registerSuccess, setRegisterSuccess] = useState(false);

  useEffect(() => {
    if (ready && isAuthenticated) {
      router.replace("/");
    }
  }, [ready, isAuthenticated, router]);

  const switchTab = (next: Tab) => {
    setTab(next);
    setError("");
    setRegisterSuccess(false);
  };

  const onLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      router.replace("/");
    } catch (err) {
      setError(errorMessage(err, "Login failed"));
    } finally {
      setLoading(false);
    }
  };

  const onRegister = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setRegisterSuccess(false);

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      await registerAdmin({ firstName, lastName, email, password });
      setRegisterSuccess(true);
      setFirstName("");
      setLastName("");
      setPassword("");
      setConfirmPassword("");
      setTab("login");
    } catch (err) {
      setError(errorMessage(err, "Registration failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300">
            <Icon type="checkroom" className="text-3xl" />
          </div>
          <h1 className="text-3xl font-bold text-dark dark:text-light">
            WearNext
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Admin Panel
          </p>
        </div>

        <div className="mb-6">
          <SegmentedControl
            key={tab}
            value={tab}
            defaultValue={tab === "login" ? "first" : "second"}
            onValueChange={(value) => switchTab(value as Tab)}
            options={{
              first: { value: "login", label: "Sign In" },
              second: { value: "register", label: "Create Admin" },
            }}
          />
        </div>

        <Card className="bg-[var(--surface)] shadow-sm">
          <CardContent>
            {tab === "login" ? (
              <form onSubmit={onLogin} className="flex flex-col gap-5">
                <Input
                  id="email"
                  label="Email"
                  type="email"
                  autoComplete="email"
                  placeholder="admin@wearnext.com"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
                <Input
                  id="password"
                  label="Password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                {registerSuccess && (
                  <p className="text-sm text-green-600 dark:text-green-400">
                    Admin account created! You can now sign in.
                  </p>
                )}
                {error && <p className="text-sm text-red-500">{error}</p>}
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={loading}
                  label={loading ? "Signing in…" : "Sign in"}
                  className="w-full"
                />
              </form>
            ) : (
              <form onSubmit={onRegister} className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    id="firstName"
                    label="First Name"
                    autoComplete="given-name"
                    required
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                  />
                  <Input
                    id="lastName"
                    label="Last Name"
                    autoComplete="family-name"
                    required
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                  />
                </div>
                <Input
                  id="registerEmail"
                  label="Email"
                  type="email"
                  autoComplete="email"
                  placeholder="admin@wearnext.com"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
                <Input
                  id="registerPassword"
                  label="Password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <Input
                  id="confirmPassword"
                  label="Confirm Password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
                {error && <p className="text-sm text-red-500">{error}</p>}
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={loading}
                  label={loading ? "Creating…" : "Create Admin Account"}
                  className="w-full"
                />
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
