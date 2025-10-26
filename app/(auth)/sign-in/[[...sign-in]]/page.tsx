import { SignIn } from "@clerk/nextjs";

export default function Page() {
  return (
    <div className="authShell">
      <section className="authLeft">
        <div className="authCard">
          <p className="eyebrow">Start your journey</p>
          <h1 className="authTitle">Sign In to Mombasa Shiphandlers</h1>
          <SignIn
            appearance={{
              variables: { colorPrimary: "#3b82f6", colorText: "#111827" },
              elements: { formButtonPrimary: "authPrimaryBtn" },
            }}
            routing="path"
            path="/sign-in"
            signUpUrl="/sign-up"
            afterSignInUrl="/dashboard"
            afterSignUpUrl="/dashboard"
          />
        </div>
      </section>
      <aside className="authRight" />
    </div>
  );
}
