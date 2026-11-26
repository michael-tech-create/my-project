import { FcGoogle } from "react-icons/fc";
import { loginWithGoogle } from "./actions";
import { Card } from "@/components/ui/Card";
import { AuthorizationCheck } from "@/config/authorization-checks";
import { getAuthSetupStatus } from "@/lib/auth/config";

export default async function LoginPage({ searchParams }) {
  await AuthorizationCheck();
  const query = await searchParams;
  const setup = getAuthSetupStatus();
  const showSetupMessage = !setup.ready || query?.setup === "required";

  return (
    <main className="grid min-h-[70vh] place-items-center bg-page px-4 py-12 text-copy">
      <Card className="w-full max-w-md p-6 sm:p-8">
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand text-lg font-black text-white dark:text-[#100f18]">
          CS
        </div>
        <h1 className="mt-5 text-center text-2xl font-semibold tracking-tight">Welcome to Campus SkillHub</h1>
        <p className="mx-auto mt-2 max-w-sm text-center text-sm leading-6 text-copy-muted">
          Sign in once to manage your profile and take part in the campus talent marketplace.
        </p>

        {showSetupMessage ? (
          <div className="mt-7 rounded-xl border border-amber-300/50 bg-amber-50 p-4 text-sm leading-6 text-amber-950 dark:border-amber-300/20 dark:bg-amber-300/10 dark:text-amber-100" role="status">
            <p className="font-semibold">Sign-in setup is incomplete.</p>
            <p className="mt-1">Configure the required values in `.env.local` using `.env.example`, then restart the app.</p>
            {!setup.ready && setup.missing.length ? (
              <p className="mt-2 text-xs">Missing: {setup.missing.join(", ")}</p>
            ) : null}
          </div>
        ) : (
          <form action={loginWithGoogle} className="mt-7">
            <button className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-copy transition hover:border-brand/40 hover:bg-brand-soft" type="submit">
              <FcGoogle aria-hidden="true" className="text-xl" />
              Continue with Google
            </button>
          </form>
        )}
        <p className="mt-5 text-center text-xs leading-5 text-copy-muted">
          Your Google account is used for sign-in. Campus SkillHub does not ask for a separate marketplace password.
        </p>
      </Card>
    </main>
  );
}
