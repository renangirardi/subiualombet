"use server";

import { redirect } from "next/navigation";
import { endSession } from "@/lib/auth/endSession";
import { startGoogleSignIn } from "@/lib/auth/startGoogleSignIn";
import { startTestSignIn } from "@/lib/auth/startTestSignIn";

export async function signInAction(): Promise<void> {
  redirect(await startGoogleSignIn());
}

/** Public like any server action: it refuses outside local development. */
export async function testSignInAction(formData: FormData): Promise<void> {
  const choice = formData instanceof FormData ? formData.get("friend") : null;
  redirect(await startTestSignIn(choice));
}

export async function signOutAction(): Promise<void> {
  await endSession();
  redirect("/");
}
