"use server";

import { redirect } from "next/navigation";
import { endSession } from "@/lib/auth/endSession";
import { startGoogleSignIn } from "@/lib/auth/startGoogleSignIn";

export async function signInAction(): Promise<void> {
  redirect(await startGoogleSignIn());
}

export async function signOutAction(): Promise<void> {
  await endSession();
  redirect("/");
}
