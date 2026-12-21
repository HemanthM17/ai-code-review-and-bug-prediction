
import { Link } from "react-router-dom";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function LoginRequired() {
  return (
    <section className="container mx-auto px-4 py-16">
      <Card className="max-w-3xl mx-auto p-10 text-center space-y-6">

        <div className="flex justify-center">
          <div className="rounded-full bg-primary/10 p-5">
            <LockKeyhole className="h-10 w-10 text-primary" />
          </div>
        </div>

        <h2 className="text-3xl font-bold">
          Sign in to analyze your code
        </h2>

        <p className="text-muted-foreground">
          Create a free account to access advanced code analysis,
          AI-powered fixes, bug detection and code execution.
        </p>

        <Button
          asChild
          size="lg"
          className="bg-gradient-primary text-primary-foreground"
        >
          <Link
            to="/auth"
            state={{ from: { pathname: "/" } }}
          >
            Sign In / Create Account
          </Link>
        </Button>

        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-primary" />
          Secure access to Python and Java tools
        </div>

      </Card>
    </section>
  );
}
