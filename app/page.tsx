import {
  SignedIn,
  SignedOut,
  RedirectToSignIn,
  UserButton,
} from "@clerk/nextjs";
import Link from "next/link";

export default function Home() {
  return (
    <>
      <SignedOut>
        <RedirectToSignIn />
      </SignedOut>
      <SignedIn>
        <main className="p-8">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-semibold">Welcome</h1>
            <UserButton afterSignOutUrl="/sign-in" />
          </div>
          <p className="mt-4">
            Go to{" "}
            <Link href="/dashboard" className="text-blue-600">
              Dashboard
            </Link>
          </p>
        </main>
      </SignedIn>
    </>
  );
}
