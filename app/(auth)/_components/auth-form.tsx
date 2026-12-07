"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signInAction, signUpAction, type AuthState } from "@/lib/actions/auth";

const initialState: AuthState = {};

export const AuthForm = ({ mode }: { mode: "sign-in" | "sign-up" }) => {
  const action = mode === "sign-in" ? signInAction : signUpAction;
  const [state, formAction, pending] = useActionState(action, initialState);

  const isSignIn = mode === "sign-in";

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-1 text-center">
        <h1 className="text-xl font-semibold">
          {isSignIn ? "Sign in to Zotion" : "Create your account"}
        </h1>
        <p className="text-muted-foreground text-sm">
          {isSignIn
            ? "Welcome back. Enter your email and password."
            : "Use an email address and a password of at least 8 characters."}
        </p>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium" htmlFor="email">
          Email address
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium" htmlFor="password">
          Password
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={isSignIn ? "current-password" : "new-password"}
          required
          minLength={8}
          placeholder="••••••••"
        />
      </div>

      {state.error && (
        <p className="text-sm text-rose-500" role="alert">
          {state.error}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Please wait..." : isSignIn ? "Sign in" : "Sign up"}
      </Button>

      <p className="text-muted-foreground text-center text-sm">
        {isSignIn ? (
          <>
            Don&apos;t have an account?{" "}
            <Link href="/sign-up" className="underline">
              Sign up
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href="/sign-in" className="underline">
              Sign in
            </Link>
          </>
        )}
      </p>
    </form>
  );
};
