import { ProfileWrapper } from "@/components";
import { PangongPixelFooter } from "@/components/PangongPixelFooter";

export default async function ProfilePage() {
  return (
    <div className="min-h-full flex flex-col justify-between">
      <div className="w-full flex items-center justify-center py-10 px-4">
        <div className="space-y-6 w-full max-w-4xl">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Profile</h1>
            <p className="text-muted-foreground">
              Manage your account settings and profile information.
            </p>
          </div>
          <ProfileWrapper />
        </div>
      </div>
      <PangongPixelFooter />
    </div>
  );
}
