import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { ROLE_LABELS } from "@/lib/constants";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { NotificationPrefs } from "@/components/settings/notification-prefs";
import { PasswordForm, ProfileForm } from "@/components/settings/profile-forms";
import { fmtDateTime, money } from "@/lib/utils";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requirePage("dashboard");
  const me = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, include: { manager: { select: { name: true } } } });
  const sells = me.role === "SALES_EXECUTIVE" || me.role === "SALES_MANAGER";
  return (
    <>
      <PageHeader title="Profile & notifications" description="Your details, password and which in-app notifications you get." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid content-start gap-6">
          <Card>
            <div className="flex items-center gap-4 border-b border-line-subtle px-5 py-4">
              <Avatar name={me.name} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-h4 font-semibold text-heading">{me.name}</p>
                <p className="flex flex-wrap items-center gap-2 text-small text-text-muted">
                  <Badge tone="navy">{ROLE_LABELS[me.role]}</Badge>
                  {me.manager && <span>Reports to {me.manager.name}</span>}
                  {me.lastLoginAt && <span>· Last sign-in {fmtDateTime(me.lastLoginAt)}</span>}
                </p>
              </div>
            </div>
            <ProfileForm email={me.email} values={{ name: me.name, title: me.title ?? "", phone: me.phone ?? "" }} />
          </Card>
          <Card>
            <CardHeader><CardTitle>Notifications</CardTitle></CardHeader>
            <NotificationPrefs initial={{ notifyLeadAssigned: me.notifyLeadAssigned, notifyTaskDue: me.notifyTaskDue, notifyDealWon: me.notifyDealWon, notifyMentions: me.notifyMentions, notifyEmailDigest: me.notifyEmailDigest }} />
          </Card>
        </div>
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader><CardTitle>Change password</CardTitle></CardHeader>
            <PasswordForm />
          </Card>
          {sells && (
            <Card>
              <CardHeader><CardTitle>My targets</CardTitle></CardHeader>
              <dl className="grid grid-cols-2 gap-4 p-5">
                {[
                  ["Calls / day", me.dailyCallTarget],
                  ["Activities / day", me.dailyActivityTarget],
                  ["New leads / month", me.monthlyLeadTarget],
                  ["Revenue / month", money(me.monthlyRevenueTarget.toNumber(), "USD", { compact: true })],
                ].map(([k, v]) => (
                  <div key={k as string}>
                    <dt className="text-small text-text-muted">{k}</dt>
                    <dd className="num text-kpi-sm font-extrabold text-heading">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="border-t border-line-subtle px-5 py-3 text-small text-text-muted">Targets are set by your manager or an admin.</p>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
